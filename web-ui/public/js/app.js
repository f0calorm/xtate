// Main application logic
class XtateApp {
    constructor() {
        this.ws = null;
        this.currentScanId = null;
        this.scanStartTime = null;
        this.elapsedTimeInterval = null;
        
        this.init();
    }
    
    async init() {
        this.setupWebSocket();
        this.setupNavigation();
        this.setupEventListeners();
        await this.loadModules();
        await this.loadInfo();
    }
    
    setupWebSocket() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        this.ws = new WebSocket(`${protocol}//${window.location.host}`);
        
        this.ws.onopen = () => {
            console.log('WebSocket connected');
            this.updateConnectionStatus('connected');
        };
        
        this.ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            this.handleWebSocketMessage(data);
        };
        
        this.ws.onerror = (error) => {
            console.error('WebSocket error:', error);
            this.updateConnectionStatus('disconnected');
        };
        
        this.ws.onclose = () => {
            console.log('WebSocket disconnected');
            this.updateConnectionStatus('disconnected');
            // Reconnect after 3 seconds
            setTimeout(() => this.setupWebSocket(), 3000);
        };
    }
    
    handleWebSocketMessage(data) {
        switch (data.type) {
            case 'scan-output':
                this.appendConsole(data.data);
                if (data.stats) {
                    this.updateStats(data.stats);
                }
                break;
            case 'scan-error':
                this.appendConsole(data.data, 'error');
                break;
            case 'scan-complete':
                this.onScanComplete(data);
                break;
            case 'scan-stopped':
                this.onScanStopped(data);
                break;
        }
    }
    
    updateConnectionStatus(status) {
        const statusEl = document.getElementById('connection-status');
        const dotEl = statusEl.querySelector('.status-dot');
        
        dotEl.className = 'status-dot';
        
        switch (status) {
            case 'connecting':
                dotEl.classList.add('status-connecting');
                statusEl.childNodes[1].textContent = 'Connecting';
                break;
            case 'connected':
                dotEl.classList.add('status-connected');
                statusEl.childNodes[1].textContent = 'Connected';
                break;
            case 'disconnected':
                dotEl.classList.add('status-disconnected');
                statusEl.childNodes[1].textContent = 'Disconnected';
                break;
        }
    }
    
    setupNavigation() {
        const navItems = document.querySelectorAll('.nav-item');
        
        navItems.forEach(item => {
            item.addEventListener('click', () => {
                const tab = item.dataset.tab;
                this.switchTab(tab);
            });
        });
    }
    
    switchTab(tabName) {
        // Update nav items
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
            if (item.dataset.tab === tabName) {
                item.classList.add('active');
            }
        });
        
        // Update tab content
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.remove('active');
        });
        document.getElementById(`tab-${tabName}`).classList.add('active');
        
        // Load data if needed
        if (tabName === 'history') {
            this.loadHistory();
        }
    }
    
    setupEventListeners() {
        // Rate slider sync
        const rateInput = document.getElementById('rate');
        const rateSlider = document.getElementById('rate-slider');
        
        rateInput.addEventListener('input', (e) => {
            rateSlider.value = e.target.value;
        });
        
        rateSlider.addEventListener('input', (e) => {
            rateInput.value = e.target.value;
        });
        
        // Clear console
        document.getElementById('clear-console-btn').addEventListener('click', () => {
            document.getElementById('console').innerHTML = '';
        });
        
        // Module descriptions
        document.getElementById('scan-module').addEventListener('change', (e) => {
            this.showModuleDescription('scan', e.target.value);
        });
        
        document.getElementById('probe-module').addEventListener('change', (e) => {
            this.showModuleDescription('probe', e.target.value);
        });
    }
    
    async loadInfo() {
        try {
            const response = await fetch('/api/info');
            const data = await response.json();
            document.getElementById('version').textContent = data.version || 'Xtate v1.0';
        } catch (error) {
            console.error('Failed to load info:', error);
        }
    }
    
    async loadModules() {
        try {
            // Load scan modules
            const scanResponse = await fetch('/api/modules/scan');
            const scanData = await scanResponse.json();
            this.populateScanModules(scanData.modules);
            
            // Load probe modules
            const probeResponse = await fetch('/api/modules/probe');
            const probeData = await probeResponse.json();
            this.populateProbeModules(probeData.modules);
            
            // Populate modules tab
            this.populateModulesTab(scanData.modules, probeData.modules);
        } catch (error) {
            console.error('Failed to load modules:', error);
        }
    }
    
    populateScanModules(modules) {
        const select = document.getElementById('scan-module');
        select.innerHTML = '<option value="">Select scan module...</option>';
        
        modules.forEach(module => {
            const option = document.createElement('option');
            option.value = module.name;
            option.textContent = module.name;
            option.dataset.description = module.description;
            select.appendChild(option);
        });
    }
    
    populateProbeModules(modules) {
        const select = document.getElementById('probe-module');
        select.innerHTML = '<option value="">None</option>';
        
        modules.forEach(module => {
            const option = document.createElement('option');
            option.value = module.name;
            option.textContent = module.name;
            option.dataset.description = module.description;
            select.appendChild(option);
        });
    }
    
    populateModulesTab(scanModules, probeModules) {
        const scanList = document.getElementById('scan-modules-list');
        const probeList = document.getElementById('probe-modules-list');
        
        scanList.innerHTML = '';
        probeList.innerHTML = '';
        
        scanModules.forEach(module => {
            const item = this.createModuleItem(module);
            scanList.appendChild(item);
        });
        
        probeModules.forEach(module => {
            const item = this.createModuleItem(module);
            probeList.appendChild(item);
        });
    }
    
    createModuleItem(module) {
        const div = document.createElement('div');
        div.className = 'module-item';
        div.innerHTML = `
            <div class="module-name">${module.name}</div>
            <div class="module-desc">${module.description}</div>
        `;
        return div;
    }
    
    showModuleDescription(type, moduleName) {
        const descEl = document.getElementById(`${type}-module-desc`);
        const select = document.getElementById(`${type}-module`);
        const option = select.querySelector(`option[value="${moduleName}"]`);
        
        if (option && option.dataset.description) {
            descEl.textContent = option.dataset.description;
        } else {
            descEl.textContent = '';
        }
    }
    
    appendConsole(text, type = 'info') {
        const consoleEl = document.getElementById('console');
        const line = document.createElement('div');
        line.className = `console-line ${type}`;
        line.textContent = text;
        consoleEl.appendChild(line);
        consoleEl.scrollTop = consoleEl.scrollHeight;
    }
    
    updateStats(stats) {
        if (stats.sent !== undefined) {
            document.getElementById('stat-sent').textContent = stats.sent.toLocaleString();
        }
        if (stats.received !== undefined) {
            document.getElementById('stat-received').textContent = stats.received.toLocaleString();
        }
        if (stats.rate !== undefined) {
            document.getElementById('stat-rate').textContent = `${Math.round(stats.rate).toLocaleString()} pps`;
        }
    }
    
    updateElapsedTime() {
        if (this.scanStartTime) {
            const elapsed = Math.floor((Date.now() - this.scanStartTime) / 1000);
            const minutes = Math.floor(elapsed / 60);
            const seconds = elapsed % 60;
            document.getElementById('stat-time').textContent = `${minutes}m ${seconds}s`;
        }
    }
    
    onScanComplete(data) {
        this.appendConsole(`\nScan completed with exit code ${data.code}`, 
            data.code === 0 ? 'success' : 'error');
        
        if (this.elapsedTimeInterval) {
            clearInterval(this.elapsedTimeInterval);
        }
        
        document.getElementById('start-scan-btn').disabled = false;
        document.getElementById('stop-scan-btn').disabled = true;
        
        // Load results
        this.loadResults(data.scanId);
    }
    
    onScanStopped(data) {
        this.appendConsole('\nScan stopped by user', 'warning');
        
        if (this.elapsedTimeInterval) {
            clearInterval(this.elapsedTimeInterval);
        }
        
        document.getElementById('start-scan-btn').disabled = false;
        document.getElementById('stop-scan-btn').disabled = true;
    }
    
    async loadResults(scanId) {
        try {
            const response = await fetch(`/api/results/${scanId}`);
            const data = await response.json();
            window.resultsManager.setResults(data.results);
            this.switchTab('results');
        } catch (error) {
            console.error('Failed to load results:', error);
        }
    }
    
    async loadHistory() {
        try {
            const response = await fetch('/api/scans');
            const data = await response.json();
            this.displayHistory(data.scans);
        } catch (error) {
            console.error('Failed to load history:', error);
        }
    }
    
    displayHistory(scans) {
        const historyList = document.getElementById('history-list');
        
        if (scans.length === 0) {
            historyList.innerHTML = '<div class="no-results">No scan history available.</div>';
            return;
        }
        
        historyList.innerHTML = '';
        
        scans.reverse().forEach(scan => {
            const item = document.createElement('div');
            item.className = 'history-item';
            item.innerHTML = `
                <div class="history-item-header">
                    <div class="history-item-title">Scan #${scan.id}</div>
                    <div class="history-item-status status-${scan.status}">${scan.status}</div>
                </div>
                <div class="history-item-details">
                    <div><strong>Targets:</strong> ${scan.targets}</div>
                    <div><strong>Module:</strong> ${scan.scanModule}</div>
                    <div><strong>Started:</strong> ${new Date(scan.startTime).toLocaleString()}</div>
                    <div><strong>Packets:</strong> ${scan.stats.sent.toLocaleString()} sent</div>
                </div>
            `;
            
            item.addEventListener('click', () => {
                this.loadResults(scan.id);
            });
            
            historyList.appendChild(item);
        });
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new XtateApp();
});
