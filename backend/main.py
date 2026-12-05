import os
import logging
from pathlib import Path

from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

from langchain_community.document_loaders import DirectoryLoader, TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_chroma import Chroma
from langchain_groq import ChatGroq
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_classic.chains import RetrievalQA
from langchain_core.prompts import PromptTemplate

logger = logging.getLogger("tadafur")
logging.basicConfig(level=logging.INFO)

# Absolute path so it works no matter which folder uvicorn is started from
DATA_DIR = Path(__file__).resolve().parent.parent / "data"

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,  # "*" origins + credentials is invalid; the frontend doesn't use cookies
    allow_methods=["*"],
    allow_headers=["*"],
)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
if not GROQ_API_KEY:
    raise RuntimeError("GROQ_API_KEY is not set. Add it in Railway > Variables (or backend/.env locally).")

# Load docs from ../data folder
loader = DirectoryLoader(
    str(DATA_DIR),
    glob="*.txt",
    loader_cls=TextLoader,
    loader_kwargs={"encoding": "utf-8", "autodetect_encoding": True},
)
docs = loader.load()
if not docs:
    raise RuntimeError(f"No .txt files found in {DATA_DIR}")

splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
chunks = splitter.split_documents(docs)
embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
db = Chroma.from_documents(chunks, embeddings)
logger.info("Indexed %d chunks from %d file(s)", len(chunks), len(docs))

llm = ChatGroq(model="openai/gpt-oss-20b", temperature=0.1, groq_api_key=GROQ_API_KEY)

PROMPT = PromptTemplate(
    input_variables=["context", "question"],
    template=(
        "You are the official Tadafur website assistant.\n"
        "Answer only from the context below. Do not invent services, prices, dates, "
        "clients or contact details. If the context does not contain the answer, say you "
        "do not have that information and direct the user to info@tadafur.com. "
        "Reply in the same language as the question.\n\n"
        "Context:\n{context}\n\n"
        "Question: {question}\n\n"
        "Answer:"
    ),
)

qa = RetrievalQA.from_chain_type(
    llm=llm,
    retriever=db.as_retriever(search_kwargs={"k": 4}),
    chain_type_kwargs={"prompt": PROMPT},
)


class Question(BaseModel):
    question: str


@app.post("/chat")
@app.post("/")  # also accept POST / so older frontend builds keep working
def chat(q: Question):
    try:
        result = qa.invoke({"query": q.question})
        return {"answer": result["result"]}
    except Exception as e:
        logger.exception("chat failed")
        raise HTTPException(status_code=500, detail=f"{type(e).__name__}: {e}")


@app.get("/")
def home():
    return {"status": "Tadafur AI is running"}
