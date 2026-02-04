// Results management logic
class ResultsManager {
    constructor() {
        this.results = [];
        this.filteredResults = [];
        this.currentPage = 1;
        this.pageSize = 50;
        
        this.setupFilters();
        this.setupPagination();
        this.setupExport();
    }
    
    setupFilters() {
        const filterInput = document.getElementById('filter-input');
        const filterStatus = document.getElementById('filter-status');
        
        filterInput.addEventListener('input', () => this.applyFilters());
        filterStatus.addEventListener('change', () => this.applyFilters());
    }
    
    setupPagination() {
        document.getElementById('prev-page').addEventListener('click', () => {
            if (this.currentPage > 1) {
                this.currentPage--;
                this.renderResults();
            }
        });
        
        document.getElementById('next-page').addEventListener('click', () => {
            const maxPage = Math.ceil(this.filteredResults.length / this.pageSize);
            if (this.currentPage < maxPage) {
                this.currentPage++;
                this.renderResults();
            }
        });
    }
    
    setupExport() {
        document.getElementById('export-csv-btn').addEventListener('click', () => {
            this.exportCSV();
        });
        
        document.getElementById('export-json-btn').addEventListener('click', () => {
            this.exportJSON();
        });
    }
    
    setResults(results) {
        this.results = results;
        this.applyFilters();
    }
    
    applyFilters() {
        const searchTerm = document.getElementById('filter-input').value.toLowerCase();
        const statusFilter = document.getElementById('filter-status').value;
        
        this.filteredResults = this.results.filter(result => {
            const matchesSearch = !searchTerm || 
                (result.ip && result.ip.toLowerCase().includes(searchTerm)) ||
                (result.port && result.port.toString().includes(searchTerm)) ||
                (result.service && result.service.toLowerCase().includes(searchTerm)) ||
                (result.banner && result.banner.toLowerCase().includes(searchTerm));
            
            const matchesStatus = statusFilter === 'all' || 
                (result.status && result.status.toLowerCase() === statusFilter);
            
            return matchesSearch && matchesStatus;
        });
        
        this.currentPage = 1;
        this.renderResults();
    }
    
    renderResults() {
        const tbody = document.getElementById('results-tbody');
        
        if (this.filteredResults.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="no-results">No results found.</td></tr>';
            this.updatePagination(0);
            return;
        }
        
        const start = (this.currentPage - 1) * this.pageSize;
        const end = start + this.pageSize;
        const pageResults = this.filteredResults.slice(start, end);
        
        tbody.innerHTML = '';
        
        pageResults.forEach(result => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${this.escapeHtml(result.ip || '-')}</td>
                <td>${result.port || '-'}</td>
                <td>${this.escapeHtml(result.protocol || '-')}</td>
                <td><span class="history-item-status status-${result.status || 'unknown'}">${result.status || '-'}</span></td>
                <td>${this.escapeHtml(result.service || '-')}</td>
                <td title="${this.escapeHtml(result.banner || '')}">${this.truncate(this.escapeHtml(result.banner || '-'), 50)}</td>
                <td>${result.timestamp ? new Date(result.timestamp).toLocaleString() : '-'}</td>
            `;
            tbody.appendChild(row);
        });
        
        this.updatePagination(this.filteredResults.length);
    }
    
    updatePagination(totalResults) {
        const maxPage = Math.ceil(totalResults / this.pageSize) || 1;
        
        document.getElementById('page-info').textContent = `Page ${this.currentPage} of ${maxPage} (${totalResults} results)`;
        document.getElementById('prev-page').disabled = this.currentPage === 1;
        document.getElementById('next-page').disabled = this.currentPage === maxPage;
    }
    
    exportCSV() {
        if (this.filteredResults.length === 0) {
            alert('No results to export');
            return;
        }
        
        const headers = ['IP', 'Port', 'Protocol', 'Status', 'Service', 'Banner', 'Timestamp'];
        const rows = this.filteredResults.map(r => [
            r.ip || '',
            r.port || '',
            r.protocol || '',
            r.status || '',
            r.service || '',
            (r.banner || '').replace(/"/g, '""'),
            r.timestamp || ''
        ]);
        
        let csv = headers.join(',') + '\n';
        rows.forEach(row => {
            csv += row.map(cell => `"${cell}"`).join(',') + '\n';
        });
        
        this.downloadFile(csv, 'xtate-results.csv', 'text/csv');
    }
    
    exportJSON() {
        if (this.filteredResults.length === 0) {
            alert('No results to export');
            return;
        }
        
        const json = JSON.stringify(this.filteredResults, null, 2);
        this.downloadFile(json, 'xtate-results.json', 'application/json');
    }
    
    downloadFile(content, filename, type) {
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    truncate(str, length) {
        return str.length > length ? str.substring(0, length) + '...' : str;
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.resultsManager = new ResultsManager();
});
