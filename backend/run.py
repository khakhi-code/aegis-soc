"""Development entry point for the Aegis SOC API.

Usage:
    python run.py                # http://127.0.0.1:8000
    python run.py --port 8001
"""
import argparse

import uvicorn


def main() -> None:
    parser = argparse.ArgumentParser(description="Aegis SOC API server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--reload", action="store_true")
    args = parser.parse_args()

    uvicorn.run(
        "app.main:app",
        host=args.host,
        port=args.port,
        reload=args.reload,
        log_level="info",
    )


if __name__ == "__main__":
    main()
