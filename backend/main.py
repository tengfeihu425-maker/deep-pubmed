from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from Bio import Entrez, Medline
import ssl
import json
import re
from openai import OpenAI
import translators as ts
from thefuzz import process 
from concurrent.futures import ThreadPoolExecutor

# ================= 配置区域 =================
Entrez.email = "your_email@example.com"
ssl._create_default_https_context = ssl._create_unverified_context

# DeepSeek 配置
DEEPSEEK_API_KEY = "sk-4c490c82867d4b03984ed3ab12388455"
DEEPSEEK_BASE_URL = "https://api.deepseek.com"

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatRequest(BaseModel):
    query: str
    api_key: str | None = None

# ==========================================
# 1. 影响因子管理器
# ==========================================
class ImpactFactorManager:
    def __init__(self):
        # 演示数据 (实际建议加载完整 CSV)
        self.db = {
            "CA-A CANCER JOURNAL FOR CLINICIANS": 254.7, "THE LANCET": 168.9, "NEW ENGLAND JOURNAL OF MEDICINE": 158.5,
            "JAMA": 120.7, "NATURE": 64.8, "SCIENCE": 56.9, "CELL": 64.5, "BMJ": 105.7,
            "NATURE MEDICINE": 82.9, "NATURE BIOTECHNOLOGY": 46.9, "CELL RESEARCH": 44.1,
            "SIGNAL TRANSDUCTION AND TARGETED THERAPY": 39.3, "MOLECULAR CANCER": 37.3,
            "GUT": 24.5, "CIRCULATION": 37.8, "BLOOD": 20.3, "PNAS": 11.1, "PLOS ONE": 3.7,
            "NATURE COMMUNICATIONS": 16.6, "SCIENCE ADVANCES": 13.6, "LANCET ONCOLOGY": 51.1
        }
        self.journal_names = list(self.db.keys())

    def get_if(self, journal_name):
        if not journal_name: return 0.0
        name_upper = journal_name.upper()
        if name_upper in self.db: return self.db[name_upper]
        match = process.extractOne(name_upper, self.journal_names, score_cutoff=90)
        if match: return self.db[match[0]]
        return 0.0

if_manager = ImpactFactorManager()

# ==========================================
# 2. 全量免费翻译
# ==========================================
def safe_translate(text):
    """
    全量翻译：不截断。
    但为了防止 Bing 接口报错，设置一个很高的安全上限 (4500字符)，
    这足够容纳 99.9% 的 PubMed 摘要了。
    """
    if not text: return ""
    
    # 仅做 API 安全限制，不做阅读截断
    limit = 4500
    txt = text[:limit]
    
    try:
        # 优先用 Bing (质量较高)
        return ts.translate_text(txt, translator='bing', to_language='zh-CHS')
    except Exception:
        try:
            # 备用 Sogou
            return ts.translate_text(txt, translator='sogou', to_language='zh-CHS')
        except Exception:
            return text # 失败返回原文

def batch_process_papers(papers):
    if not papers: return papers
    print(f"正在全量翻译 {len(papers)} 篇文献 (可能需要 10-20 秒)...")

    # 准备任务
    tasks = []
    for p in papers:
        tasks.append(p['title'])
        tasks.append(p['content']) 

    # 使用 10 个线程处理 10 篇文献 (20 个文本段)
    with ThreadPoolExecutor(max_workers=10) as executor:
        trans_results = list(executor.map(safe_translate, tasks))

    for i, p in enumerate(papers):
        p['title_zh'] = trans_results[i*2]
        p['zh_content'] = trans_results[i*2+1]
        p['impact_factor'] = if_manager.get_if(p['journal_full'] or p['journal_abbr'])

    return papers

# ==========================================
# 3. PubMed 搜索 (满载 10 篇)
# ==========================================
def search_pubmed(keyword, max_results=10): # 保持 10 篇
    print(f"搜索关键词: {keyword}")
    try:
        search_handle = Entrez.esearch(db="pubmed", term=keyword, retmax=max_results)
        search_results = Entrez.read(search_handle)
        search_handle.close()
        
        id_list = search_results["IdList"]
        if not id_list: return []

        fetch_handle = Entrez.efetch(db="pubmed", id=id_list, rettype="medline", retmode="text")
        records = Medline.parse(fetch_handle)
        
        papers = []
        for i, record in enumerate(records):
            title = record.get("TI", "Unknown Title")
            papers.append({
                "id": i + 1,
                "title": title,
                "journal": record.get("TA", "") if record.get("TA") else record.get("JT", ""),
                "journal_full": record.get("JT", ""),
                "journal_abbr": record.get("TA", ""),
                "content": record.get("AB", "No Abstract Available"),
                "url": f"https://pubmed.ncbi.nlm.nih.gov/{record.get('PMID', '')}/"
            })
        return papers
    except Exception as e:
        print(f"搜索出错: {e}")
        return []

@app.post("/api/chat")
def chat_endpoint(request: ChatRequest):
    dynamic_key = request.api_key.strip() if (request.api_key and request.api_key.strip()) else DEEPSEEK_API_KEY
    if not dynamic_key: return {"answer": "Error: API Key missing.", "references": []}

    client = OpenAI(api_key=dynamic_key, base_url=DEEPSEEK_BASE_URL)

    # 1. 提取关键词 (强制英文)
    def _get_keywords(q):
        try:
            resp = client.chat.completions.create(
                model="deepseek-chat", 
                messages=[
                    {"role": "system", "content": "You are a medical assistant. Translate the query to English keywords for PubMed. Output ONLY keywords, no explanation."},
                    {"role": "user", "content": q}
                ]
            )
            # 清洗一下结果
            k = resp.choices[0].message.content.strip()
            return k.replace('"', '').replace("'", "")
        except: 
            try: return ts.translate_text(q, translator='bing', to_language='en')
            except: return q

    # 2. 生成回答 (原文投喂 -> 中文回答)
    def _gen_answer(q, papers):
        if not papers: return "", "未找到文献。"
        
        # 【关键点】这里投喂的是 English 原文！
        # 即使前端显示的是中文，我们给 AI 的依然是原汁原味的英文，保证 AI 理解无偏差。
        context = "\n".join([f"[{p['id']}] Title: {p['title']}\nAbstract: {p['content']}" for p in papers])
        
        try:
            resp = client.chat.completions.create(
                model="deepseek-reasoner",
                messages=[
                    # 提示词要求：阅读英文材料，但必须用【中文】回答
                    {"role": "system", "content": "You are a helpful assistant. Read the following English medical abstracts and answer the user's question in Chinese. You MUST use [^ID^] citations at the end of relevant sentences."},
                    {"role": "user", "content": f"User Question: {q}\n\nEnglish References:\n{context}"}
                ]
            )
            return getattr(resp.choices[0].message, 'reasoning_content', ''), resp.choices[0].message.content
        except Exception as e: return "", str(e)

    # --- 执行流程 ---
    print(">>> 开始处理...")
    
    # Step 1: 英文关键词
    en_query = _get_keywords(request.query)
    
    # Step 2: 搜 10 篇
    papers = search_pubmed(en_query, max_results=10)
    
    # Step 3: 全量翻译 (耗时操作，但内容完整)
    papers = batch_process_papers(papers)
    
    # Step 4: AI 思考 (读英文原文，生成中文回答)
    reasoning, answer = _gen_answer(request.query, papers)

    print(">>> 处理完成")
    return {
        "reasoning": reasoning,
        "answer": answer,
        "references": papers
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)