// Scanner control logic
class ScannerController {
    constructor() {
        this.setupScanForm();
    }
    
    setupScanForm() {
        const form = document.getElementById('scan-form');
        const startBtn = document.getElementById('start-scan-btn');
        const stopBtn = document.getElementById('stop-scan-btn');
        
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.startScan();
        });
        
        stopBtn.addEventListener('click', async () => {
            await this.stopScan();
        });
    }
    
    async startScan() {
        const targets = document.getElementById('targets').value;
        const ports = document.getElementById('ports').value;
        const scanModule = document.getElementById('scan-module').value;
        const probeModule = document.getElementById('probe-module').value;
        const rate = parseInt(document.getElementById('rate').value);
        const bandwidth = document.getElementById('bandwidth').value;
        const lanMode = document.getElementById('lan-mode').checked;
        const showAll = document.getElementById('show-all').checked;
        
        if (!targets || !scanModule) {
            alert('Please fill in required fields: targets and scan module');
            return;
        }
        
        const options = {};
        if (bandwidth) options.bandwidth = bandwidth;
        if (lanMode) options.lan = true;
        if (showAll) options['show'] = 'all';
        
        const payload = {
            targets,
            ports: ports || undefined,
            scanModule,
            probeModule: probeModule || undefined,
            rate,
            options
        };
        
        try {
            const response = await fetch('/api/scan/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            
            const data = await response.json();
            
            if (response.ok) {
                window.app.currentScanId = data.scanId;
                window.app.scanStartTime = Date.now();
                
                // Show stats panel
                document.getElementById('stats-panel').style.display = 'block';
                
                // Start elapsed time counter
                window.app.elapsedTimeInterval = setInterval(() => {
                    window.app.updateElapsedTime();
                }, 1000);
                
                // Update button states
                document.getElementById('start-scan-btn').disabled = true;
                document.getElementById('stop-scan-btn').disabled = false;
                
                // Clear previous console output
                document.getElementById('console').innerHTML = '';
                
                window.app.appendConsole(`Scan #${data.scanId} started successfully`, 'success');
                window.app.appendConsole(`Command: xtate -ip ${targets} -scan ${scanModule}${ports ? ' -p ' + ports : ''}${probeModule ? ' -probe ' + probeModule : ''} -rate ${rate}`, 'info');
            } else {
                window.app.appendConsole(`Error: ${data.error}`, 'error');
            }
        } catch (error) {
            console.error('Failed to start scan:', error);
            window.app.appendConsole(`Failed to start scan: ${error.message}`, 'error');
        }
    }
    
    async stopScan() {
        if (!window.app.currentScanId) {
            return;
        }
        
        try {
            const response = await fetch(`/api/scan/stop/${window.app.currentScanId}`, {
                method: 'POST'
            });
            
            const data = await response.json();
            
            if (response.ok) {
                window.app.appendConsole('Stopping scan...', 'warning');
            } else {
                window.app.appendConsole(`Error: ${data.error}`, 'error');
            }
        } catch (error) {
            console.error('Failed to stop scan:', error);
            window.app.appendConsole(`Failed to stop scan: ${error.message}`, 'error');
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.scannerController = new ScannerController();
});
