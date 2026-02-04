const express = require('express');
const { spawn } = require('child_process');
const WebSocket = require('ws');
const bodyParser = require('body_parser');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Store active scans
const activeScans = new Map();
let scanIdCounter = 0;

// WebSocket server for real-time updates
const wss = new WebSocket.Server({ noServer: true });

wss.on('connection', (ws) => {
    console.log('Client connected via WebSocket');
    
    ws.on('message', (message) => {
        console.log('Received:', message);
    });
    
    ws.on('close', () => {
        console.log('Client disconnected');
    });
});

// Broadcast to all connected clients
function broadcast(data) {
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(data));
        }
    });
}

// API Endpoints

// Get xtate version and info
app.get('/api/info', (req, res) => {
    const xtate = spawn('../bin/xtate', ['--version']);
    let output = '';
    
    xtate.stdout.on('data', (data) => {
        output += data.toString();
    });
    
    xtate.stderr.on('data', (data) => {
        output += data.toString();
    });
    
    xtate.on('close', (code) => {
        res.json({ version: output.trim(), status: 'ready' });
    });
});

// List available scan modules
app.get('/api/modules/scan', (req, res) => {
    const xtate = spawn('../bin/xtate', ['--list-scan']);
    let output = '';
    
    xtate.stdout.on('data', (data) => {
        output += data.toString();
    });
    
    xtate.on('close', (code) => {
        const modules = parseScanModules(output);
        res.json({ modules });
    });
});

// List available probe modules
app.get('/api/modules/probe', (req, res) => {
    const xtate = spawn('../bin/xtate', ['--list-probe']);
    let output = '';
    
    xtate.stdout.on('data', (data) => {
        output += data.toString();
    });
    
    xtate.on('close', (code) => {
        const modules = parseProbeModules(output);
        res.json({ modules });
    });
});

// Get module help
app.get('/api/modules/help/:type/:name', (req, res) => {
    const { type, name } = req.params;
    const arg = type === 'scan' ? '--help-scan' : '--help-probe';
    const xtate = spawn('../bin/xtate', [arg, name]);
    let output = '';
    
    xtate.stdout.on('data', (data) => {
        output += data.toString();
    });
    
    xtate.on('close', (code) => {
        res.json({ help: output });
    });
});

// Start a scan
app.post('/api/scan/start', (req, res) => {
    const { targets, ports, scanModule, probeModule, rate, options } = req.body;
    
    if (!targets || !scanModule) {
        return res.status(400).json({ error: 'Missing required parameters' });
    }
    
    const scanId = ++scanIdCounter;
    const outputFile = `../results/scan_${scanId}_${Date.now()}.json`;
    
    // Build command arguments
    const args = [
        '-ip', targets,
        '-scan', scanModule
    ];
    
    if (ports) args.push('-p', ports);
    if (probeModule) args.push('-probe', probeModule);
    if (rate) args.push('-rate', rate.toString());
    if (options) {
        Object.entries(options).forEach(([key, value]) => {
            args.push(`--${key}`, value.toString());
        });
    }
    
    args.push('-out', 'ndjson');
    args.push('-out-arg', `-file=${outputFile}`);
    
    console.log('Starting scan:', args.join(' '));
    
    const xtate = spawn('../bin/xtate', args);
    
    const scanInfo = {
        id: scanId,
        process: xtate,
        startTime: new Date(),
        targets,
        scanModule,
        probeModule,
        outputFile,
        status: 'running',
        stats: {
            sent: 0,
            received: 0,
            rate: 0
        }
    };
    
    activeScans.set(scanId, scanInfo);
    
    xtate.stdout.on('data', (data) => {
        const output = data.toString();
        console.log('STDOUT:', output);
        
        // Parse statistics from output
        const stats = parseStats(output);
        if (stats) {
            scanInfo.stats = { ...scanInfo.stats, ...stats };
        }
        
        broadcast({
            type: 'scan-output',
            scanId,
            data: output,
            stats: scanInfo.stats
        });
    });
    
    xtate.stderr.on('data', (data) => {
        const output = data.toString();
        console.log('STDERR:', output);
        
        broadcast({
            type: 'scan-error',
            scanId,
            data: output
        });
    });
    
    xtate.on('close', (code) => {
        console.log(`Scan ${scanId} exited with code ${code}`);
        scanInfo.status = code === 0 ? 'completed' : 'failed';
        scanInfo.endTime = new Date();
        
        broadcast({
            type: 'scan-complete',
            scanId,
            code,
            stats: scanInfo.stats
        });
    });
    
    res.json({
        scanId,
        status: 'started',
        message: 'Scan initiated successfully'
    });
});

// Stop a scan
app.post('/api/scan/stop/:id', (req, res) => {
    const scanId = parseInt(req.params.id);
    const scan = activeScans.get(scanId);
    
    if (!scan) {
        return res.status(404).json({ error: 'Scan not found' });
    }
    
    if (scan.process && !scan.process.killed) {
        scan.process.kill('SIGTERM');
        scan.status = 'stopped';
        
        broadcast({
            type: 'scan-stopped',
            scanId
        });
        
        res.json({ message: 'Scan stopped successfully' });
    } else {
        res.status(400).json({ error: 'Scan already stopped' });
    }
});

// Get scan status
app.get('/api/scan/status/:id', (req, res) => {
    const scanId = parseInt(req.params.id);
    const scan = activeScans.get(scanId);
    
    if (!scan) {
        return res.status(404).json({ error: 'Scan not found' });
    }
    
    res.json({
        id: scan.id,
        status: scan.status,
        startTime: scan.startTime,
        endTime: scan.endTime,
        stats: scan.stats,
        targets: scan.targets,
        scanModule: scan.scanModule,
        probeModule: scan.probeModule
    });
});

// List all scans
app.get('/api/scans', (req, res) => {
    const scans = Array.from(activeScans.values()).map(scan => ({
        id: scan.id,
        status: scan.status,
        startTime: scan.startTime,
        endTime: scan.endTime,
        targets: scan.targets,
        scanModule: scan.scanModule,
        probeModule: scan.probeModule,
        stats: scan.stats
    }));
    
    res.json({ scans });
});

// Get scan results
app.get('/api/results/:id', (req, res) => {
    const scanId = parseInt(req.params.id);
    const scan = activeScans.get(scanId);
    
    if (!scan || !scan.outputFile) {
        return res.status(404).json({ error: 'Results not found' });
    }
    
    fs.readFile(scan.outputFile, 'utf8', (err, data) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to read results' });
        }
        
        const results = data.split('\n')
            .filter(line => line.trim())
            .map(line => {
                try {
                    return JSON.parse(line);
                } catch (e) {
                    return null;
                }
            })
            .filter(r => r !== null);
        
        res.json({ results });
    });
});

// Helper functions
function parseScanModules(output) {
    const modules = [];
    const lines = output.split('\n');
    
    for (const line of lines) {
        const match = line.match(/^\s*(\S+)\s+(.+)$/);
        if (match) {
            modules.push({
                name: match[1],
                description: match[2].trim()
            });
        }
    }
    
    return modules;
}

function parseProbeModules(output) {
    return parseScanModules(output);
}

function parseStats(output) {
    const stats = {};
    
    // Parse rate: "rate: 1000.00 kpps"
    const rateMatch = output.match(/rate:\s*([\d.]+)\s*kpps/);
    if (rateMatch) {
        stats.rate = parseFloat(rateMatch[1]) * 1000;
    }
    
    // Parse sent packets
    const sentMatch = output.match(/sent:\s*(\d+)/);
    if (sentMatch) {
        stats.sent = parseInt(sentMatch[1]);
    }
    
    // Parse received packets
    const receivedMatch = output.match(/received:\s*(\d+)/);
    if (receivedMatch) {
        stats.received = parseInt(receivedMatch[1]);
    }
    
    return Object.keys(stats).length > 0 ? stats : null;
}

// HTTP server with WebSocket upgrade
const server = app.listen(PORT, () => {
    console.log(`\n╔═══════════════════════════════════════════════╗`);
    console.log(`║   Xtate Web UI Server                        ║`);
    console.log(`╠═══════════════════════════════════════════════╣`);
    console.log(`║   Server running on port ${PORT}                ║`);
    console.log(`║   http://localhost:${PORT}                      ║`);
    console.log(`╚═══════════════════════════════════════════════╝\n`);
});

server.on('upgrade', (request, socket, head) => {
    wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
    });
});
