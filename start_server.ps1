# Starts a small local-only web server for the NHC Tridentate Explorer.
$source = @'
using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;

public static class NHCExplorerServer {
  static string TypeFor(string path) {
    switch (Path.GetExtension(path).ToLowerInvariant()) {
      case ".html": return "text/html; charset=utf-8";
      case ".js": return "text/javascript; charset=utf-8";
      case ".css": return "text/css; charset=utf-8";
      case ".csv": return "text/csv; charset=utf-8";
      default: return "application/octet-stream";
    }
  }
  static void Reply(NetworkStream stream, int status, string text, byte[] body) {
    byte[] header = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + " " + text + "\r\nContent-Type: " + TypeFor(text) + "\r\nContent-Length: " + body.Length + "\r\nConnection: close\r\n\r\n");
    stream.Write(header, 0, header.Length); stream.Write(body, 0, body.Length);
  }
  static void Handle(TcpClient client, string root) {
    using (client) using (var stream = client.GetStream()) using (var reader = new StreamReader(stream, Encoding.ASCII, false, 8192, true)) {
      string request = reader.ReadLine();
      if (String.IsNullOrEmpty(request)) return;
      string[] parts = request.Split(' '); string requestPath = parts.Length > 1 ? parts[1].Split('?')[0] : "/";
      while (!String.IsNullOrEmpty(reader.ReadLine())) { }
      string relative = Uri.UnescapeDataString(requestPath).TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
      if (String.IsNullOrWhiteSpace(relative)) relative = "index.html";
      string fullPath = Path.GetFullPath(Path.Combine(root, relative));
      if (!fullPath.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) || !File.Exists(fullPath)) {
        Reply(stream, 404, "Not Found", Encoding.UTF8.GetBytes("Not found")); return;
      }
      byte[] body = File.ReadAllBytes(fullPath);
      string header = "HTTP/1.1 200 OK\r\nContent-Type: " + TypeFor(fullPath) + "\r\nContent-Length: " + body.Length + "\r\nConnection: close\r\n\r\n";
      byte[] head = Encoding.ASCII.GetBytes(header); stream.Write(head, 0, head.Length); stream.Write(body, 0, body.Length);
    }
  }
  public static void Run(string root, int port) {
    var listener = new TcpListener(IPAddress.Loopback, port); listener.Start();
    Console.WriteLine("NHC Tridentate Explorer is running at http://localhost:" + port);
    Console.WriteLine("Press Ctrl+C to stop the server.");
    try { System.Diagnostics.Process.Start("http://localhost:" + port + "/"); } catch { }
    while (true) { Handle(listener.AcceptTcpClient(), root); }
  }
}
'@
Add-Type -TypeDefinition $source
$root = [System.IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$usedPorts = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port
$port = 8000
while ($usedPorts -contains $port) { $port++ }
[NHCExplorerServer]::Run($root, $port)
