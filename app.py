"""Railway/production entry point for the SAMS Flask frontend server."""
import sys
from pathlib import Path
BASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE_DIR / "backend"))
from sams_backend import create_app
app = create_app()
