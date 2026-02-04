# Xtate Web UI

Modern web interface for the xtate network scanner.

## Features

- **Modern, Dark-themed UI**: Clean and professional interface optimized for long scanning sessions
- **Real-time Monitoring**: Live statistics and console output via WebSocket
- **Complete Control**: Configure all scan parameters through an intuitive interface
- **Module Browser**: Explore available scan and probe modules with descriptions
- **Results Management**: View, filter, and export scan results (CSV/JSON)
- **Scan History**: Track all your scans with detailed statistics
- **Responsive Design**: Works on desktop and tablet devices

## Installation

### Prerequisites

- Node.js 14+ and npm
- Xtate binary compiled and available in `../bin/xtate`

### Setup

1. Navigate to the web-ui directory:
```bash
cd web-ui
```

2. Install dependencies:
```bash
npm install
```

3. Start the server:
```bash
npm start
```

4. Open your browser and navigate to:
```
http://localhost:3000
```

### Development Mode

For development with auto-reload:
```bash
npm run dev
```

## Configuration

### Port Configuration

By default, the server runs on port 3000. To change this, set the `PORT` environment variable:
```bash
PORT=8080 npm start
```

### Xtate Binary Path

The server expects the xtate binary at `../bin/xtate`. If your binary is located elsewhere, modify the path in `server.js`.

## Usage

### Starting a Scan

1. Click the **Scanner** tab in the sidebar
2. Configure scan parameters:
   - **Target IP/CIDR**: Single IP, range, or CIDR notation (e.g., `192.168.1.0/24`)
   - **Ports**: Single port, list, or range (e.g., `80,443,8000-9000`)
   - **Scan Module**: Select from available modules (tcp-syn, zbanner, etc.)
   - **Probe Module**: Optional probe for banner grabbing
   - **Packet Rate**: Adjust sending rate (be careful with high rates!)
3. Click **Start Scan**
4. Monitor real-time statistics and console output
5. Click **Stop Scan** to terminate early if needed

### Viewing Results

1. Click the **Results** tab
2. Use filters to search specific IPs, ports, or services
3. Export results as CSV or JSON
4. Navigate through pages if you have many results

### Scan History

1. Click the **History** tab
2. View all previous scans with statistics
3. Click any scan to load its results

### Module Browser

1. Click the **Modules** tab
2. Browse available scan and probe modules
3. View module descriptions

## Architecture

### Backend (Node.js/Express)

- **HTTP API**: RESTful endpoints for scan control and data retrieval
- **WebSocket Server**: Real-time updates for scan output and statistics
- **Process Management**: Spawns and manages xtate processes
- **Result Storage**: Saves scan results as NDJSON files

### Frontend (Vanilla JavaScript)

- **app.js**: Main application logic, WebSocket handling, navigation
- **scanner.js**: Scan configuration and control
- **results.js**: Results display, filtering, and export
- **styles.css**: Modern dark theme with responsive design

## API Endpoints

### GET /api/info
Get xtate version and status

### GET /api/modules/scan
List available scan modules

### GET /api/modules/probe
List available probe modules

### GET /api/modules/help/:type/:name
Get help for specific module

### POST /api/scan/start
Start a new scan
```json
{
  "targets": "192.168.1.0/24",
  "ports": "80,443",
  "scanModule": "tcp-syn",
  "probeModule": "http",
  "rate": 1000,
  "options": {}
}
```

### POST /api/scan/stop/:id
Stop a running scan

### GET /api/scan/status/:id
Get scan status and statistics

### GET /api/scans
List all scans

### GET /api/results/:id
Get results for specific scan

## Security Notes

⚠️ **Important**: This web interface spawns xtate processes with user-supplied parameters. In a production environment:

1. Add authentication and authorization
2. Validate and sanitize all inputs
3. Run behind a reverse proxy (nginx/Apache)
4. Use HTTPS for encrypted connections
5. Implement rate limiting
6. Restrict access to trusted networks only

## Troubleshooting

### Scan doesn't start
- Check that xtate binary path is correct
- Verify xtate has necessary permissions (raw sockets, etc.)
- Check console for error messages

### WebSocket disconnects frequently
- Check firewall settings
- Ensure proxy/load balancer supports WebSocket

### High memory usage
- Large scan results are loaded into memory
- Consider implementing pagination on backend
- Clear old scan results periodically

## License

This web UI follows the same license as xtate (AGPL-3.0).
