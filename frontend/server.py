#!/usr/bin/env python3
import os
import http.server
import socketserver
import webbrowser
from pathlib import Path

# Configuration
PORT = 8000
FRONTEND_DIR = Path(__file__).parent  # Current directory (frontend)

class CustomHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(FRONTEND_DIR), **kwargs)
    
    def end_headers(self):
        # Enable CORS for all requests
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()
    
    def do_OPTIONS(self):
        # Handle preflight requests
        self.send_response(200)
        self.end_headers()

def start_server():
    """Start the frontend server"""
    os.chdir(FRONTEND_DIR)
    
    # Change to the frontend directory
    if not FRONTEND_DIR.exists():
        print(f"Error: Frontend directory not found at {FRONTEND_DIR}")
        return
    
    # Create server
    with socketserver.TCPServer(("", PORT), CustomHTTPRequestHandler) as httpd:
        print(f"🌐 Frontend Server Started")
        print(f"📁 Serving directory: {FRONTEND_DIR}")
        print(f"🔗 Local URL: http://localhost:{PORT}")
        print(f"🌍 Network URL: http://{get_local_ip()}:{PORT}")
        print(f"📱 Open browser automatically...")
        
        # Open browser automatically
        try:
            webbrowser.open(f'http://localhost:{PORT}')
        except:
            print("⚠️  Could not open browser automatically")
        
        print("\n📝 Press Ctrl+C to stop the server")
        print("=" * 50)
        
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n🛑 Server stopped by user")

def get_local_ip():
    """Get local IP address"""
    try:
        # Connect to a remote address to get local IP
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except:
        return "127.0.0.1"

if __name__ == "__main__":
    start_server()
