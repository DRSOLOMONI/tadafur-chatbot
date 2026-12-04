import os
from dotenv import load_dotenv
load_dotenv()
from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
import langchain_community.document_loaders
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_chroma import Chroma
from langchain_groq import ChatGroq
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_classic.chains import RetrievalQA


app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load docs from ../data folder
loader = langchain_community.document_loaders.DirectoryLoader("../data", glob="*.txt", loader_cls=langchain_community.document_loaders.TextLoader, loader_kwargs={'encoding': 'utf-8', 'autodetect_encoding': True}, show_progress=True)
docs = loader.load()
splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
chunks = splitter.split_documents(docs)
embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
db = Chroma.from_documents(chunks, embeddings)

llm = ChatGroq(model="openai/gpt-oss-20b", temperature=0.1, groq_api_key=os.getenv("GROQ_API_KEY"))
qa = RetrievalQA.from_chain_type(llm=llm, retriever=db.as_retriever(search_kwargs={"k": 3}))

class Question(BaseModel):
    question: str

@app.post("/chat")
def chat(q: Question):
    result = qa.invoke(q.question)
    return {"answer": result["result"]}

@app.get("/")
def home():
    return {"status": "Tadafur AI is running"}