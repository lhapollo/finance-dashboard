import os
from pathlib import Path

# Local default matches docker-compose; override with the DATABASE_URL env var.
DATABASE_URL = os.environ.get(
    "DATABASE_URL", "postgresql+psycopg://finance:change-me@localhost:5432/finance"
)

# The gitignored folder with real CSVs and personal settings. backend/../data on your Mac;
# docker-compose mounts the same folder at /data, which this also resolves to inside Docker.
DATA_DIR = Path(os.environ.get("DATA_DIR", Path(__file__).resolve().parents[2] / "data"))

FRONTEND_ORIGINS = os.environ.get("FRONTEND_ORIGINS", "http://localhost:3000").split(",")

# Plaid (bank connections). Empty values mean "not set up yet": the app still runs, and the
# Plaid endpoints say what's missing.
PLAID_CLIENT_ID = os.environ.get("PLAID_CLIENT_ID", "")
PLAID_ENV = os.environ.get("PLAID_ENV", "sandbox")  # sandbox / production
PLAID_SECRET = os.environ.get(
    "PLAID_SECRET_PROD" if PLAID_ENV == "production" else "PLAID_SECRET_SANDBOX", ""
)
# Key for encrypting access tokens before they're saved (see app/services/secrets.py).
PLAID_TOKEN_KEY = os.environ.get("PLAID_TOKEN_KEY", "")

# Whose "today" the app uses: budget dates, "this month", what counts as in the future. The
# server runs in UTC, which is already tomorrow on a Toronto evening.
TIMEZONE = os.environ.get("TIMEZONE", "America/Toronto")

# The Ask page's AI (see app/ai/providers.py). Gemini's free tier may train on what it's
# sent, so by default it only answers when the app is on the fake demo database.
AI_PROVIDER = os.environ.get("AI_PROVIDER", "gemini")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
# Ollama: a model running on this Mac (https://ollama.com), so nothing leaves your computer.
# The backend runs in Docker, where the Mac itself is host.docker.internal.
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://host.docker.internal:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "qwen3.5:9b")
# How much text the model can see at once (tokens). Ollama's default is small and it cuts
# off the rest without saying so; the instructions, tools and results need room.
OLLAMA_NUM_CTX = int(os.environ.get("OLLAMA_NUM_CTX", "16384"))
# Let the model think before answering: "true" (slower, sometimes more accurate), "false",
# or empty for the model's default.
OLLAMA_THINK = os.environ.get("OLLAMA_THINK", "false").lower()
# Set to "true" only once the provider is one you're OK sending real finances to.
AI_ALLOW_REAL_DATA = os.environ.get("AI_ALLOW_REAL_DATA", "false").lower() == "true"
