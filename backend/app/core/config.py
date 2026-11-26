import os
from pathlib import Path
from dataclasses import dataclass
from dotenv import load_dotenv

# Load .env file
load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent.parent
STORAGE_DIR = Path(os.getenv("STORAGE_DIR", str(BASE_DIR.parent / "storage")))
UPLOADS_DIR = STORAGE_DIR / "uploads"
MASKS_DIR = STORAGE_DIR / "masks"
DEPTH_DIR = STORAGE_DIR / "depth"
GENERATED_DIR = STORAGE_DIR / "generated"

# Ensure directories exist
for directory in [STORAGE_DIR, UPLOADS_DIR, MASKS_DIR, DEPTH_DIR, GENERATED_DIR]:
    directory.mkdir(parents=True, exist_ok=True)

@dataclass
class Settings:
    PROJECT_NAME: str = "LumaSpace"
    VERSION: str = "1.0.0"
    API_V1_PREFIX: str = "/api"
    
    # Storage
    STORAGE_DIR: Path = STORAGE_DIR
    UPLOADS_DIR: Path = UPLOADS_DIR
    MASKS_DIR: Path = MASKS_DIR
    DEPTH_DIR: Path = DEPTH_DIR
    GENERATED_DIR: Path = GENERATED_DIR
    
    # Compute
    USE_GPU: bool = os.getenv("USE_GPU", "false").lower() == "true"
    DEVICE: str = "cuda" if USE_GPU and os.getenv("USE_GPU") == "true" else "cpu"
    
    # Models
    SEGMENTATION_MODEL: str = os.getenv(
        "DEFAULT_SEGMENTATION_MODEL",
        "nvidia/segformer-b0-finetuned-ade-512-512"
    )
    DEPTH_MODEL: str = os.getenv(
        "DEFAULT_DEPTH_MODEL",
        "depth-anything/Depth-Anything-V2-Small-hf"
    )
    CLIP_MODEL: str = os.getenv(
        "DEFAULT_CLIP_MODEL",
        "openai/clip-vit-base-patch32"
    )
    
    # AI Keys
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    ANTHROPIC_API_KEY: str = os.getenv("ANTHROPIC_API_KEY", "")
    HF_TOKEN: str = os.getenv("HF_TOKEN", "")

settings = Settings()
