"""Start the Sternfield Academic Management System local web server."""
import os
from backend.sams_backend import create_app

app = create_app()

if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5000"))
    try:
        from waitress import serve
        print(f"\nSAMS is running at: http://127.0.0.1:{port}")
        print(f"Health check: http://127.0.0.1:{port}/api/health\n")
        serve(app, host=host, port=port)
    except ImportError:
        print(f"\nSAMS is running at: http://127.0.0.1:{port}")
        print(f"Health check: http://127.0.0.1:{port}/api/health\n")
        app.run(host=host, port=port, debug=False)
