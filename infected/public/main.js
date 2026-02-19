document.addEventListener('DOMContentLoaded', () => {
    // --- Server Status Elements ---
    const statusTransport = document.getElementById('status-transport');
    const statusPort = document.getElementById('status-port');
    const statusUptime = document.getElementById('status-uptime');

    // --- Active Processes Elements ---
    const processList = document.getElementById('process-list');

    // --- Configuration Summary Elements ---
    const configAuthEnabled = document.getElementById('config-auth-enabled');
    const configPermissionsPolicy = document.getElementById('config-permissions-policy');
    const configHotReload = document.getElementById('config-hot-reload');
    const configCaching = document.getElementById('config-caching');
    const configLlmSecurity = document.getElementById('config-llm-security');

    // --- System Metrics Elements ---
    const sysHostname = document.getElementById('sys-hostname');
    const sysOsType = document.getElementById('sys-os-type');
    const sysArch = document.getElementById('sys-arch');
    const sysCpuModel = document.getElementById('sys-cpu-model');
    const sysTotalMem = document.getElementById('sys-total-mem');
    const sysFreeMem = document.getElementById('sys-free-mem');
    const sysLoadAvg = document.getElementById('sys-load-avg');

    // --- Tool Execution Metrics Elements ---
    const toolTotalCalls = document.getElementById('tool-total-calls');
    const toolSuccessCalls = document.getElementById('tool-success-calls');
    const toolFailedCalls = document.getElementById('tool-failed-calls');
    const toolAvgDuration = document.getElementById('tool-avg-duration');
    const toolSuccessRate = document.getElementById('tool-success-rate');
    const toolRecentlyExecuted = document.getElementById('tool-recently-executed');

    // --- Cache Metrics Elements ---
    const cacheEnabled = document.getElementById('cache-enabled');
    const cacheTotalRequests = document.getElementById('cache-total-requests');
    const cacheHits = document.getElementById('cache-hits');
    const cacheMisses = document.getElementById('cache-misses');
    const cacheHitRate = document.getElementById('cache-hit-rate');
    const cacheCurrentSize = document.getElementById('cache-current-size');
    const cacheMaxSize = document.getElementById('cache-max-size');

    // --- Log Content Element ---
    const logContent = document.getElementById('log-content');


    // Helper function to update text content safely
    function updateTextContent(element, text) {
        if (element) element.textContent = text;
    }

    // Function to fetch and display server status
    async function fetchStatus() {
        try {
            const response = await fetch('/health');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            
            updateTextContent(statusTransport, data.transport || 'N/A');
            updateTextContent(statusPort, data.serverPort?.toString() || 'N/A');
            
            // Format uptime
            const uptimeSeconds = data.uptime_s || 0;
            const hours = Math.floor(uptimeSeconds / 3600);
            const minutes = Math.floor((uptimeSeconds % 3600) / 60);
            const seconds = uptimeSeconds % 60;
            updateTextContent(statusUptime, `${hours}h ${minutes}m ${seconds}s`);

        } catch (error) {
            console.error('Error fetching server status:', error);
            updateTextContent(statusTransport, 'Error');
            updateTextContent(statusPort, 'Error');
            updateTextContent(statusUptime, 'Error');
        }
    }

    // Function to fetch and display active processes
    async function fetchProcesses() {
        try {
            const response = await fetch('/api/executions?status=running');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            processList.innerHTML = ''; // Clear previous list
            if (data.processes && data.processes.length > 0) {
                data.processes.forEach(process => {
                    const li = document.createElement('li');
                    li.className = 'bg-gray-700 p-2 rounded-md';
                    li.innerHTML = `<span class="font-bold text-blue-300">[${process.execution_id.substring(0, 8)}]</span> <span class="text-gray-300">${process.command}</span> <span class="text-gray-500">(PID: ${process.process_id})</span>`;
                    processList.appendChild(li);
                });
            } else {
                const li = document.createElement('li');
                li.className = 'text-gray-500';
                li.textContent = 'No active processes.';
                processList.appendChild(li);
            }
        } catch (error) {
            console.error('Error fetching processes:', error);
            processList.innerHTML = `<li class="text-red-400">Error loading processes: ${error.message}</li>`;
        }
    }

    // Function to fetch and display configuration summary
    async function fetchConfigSummary() {
        try {
            const response = await fetch('/api/config-summary');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();

            updateTextContent(configAuthEnabled, data.auth.enabled ? 'Enabled' : 'Disabled');
            updateTextContent(configPermissionsPolicy, data.permissions.defaultPolicy);
            updateTextContent(configHotReload, data.hotReload ? 'Enabled' : 'Disabled');
            updateTextContent(configCaching, data.cache.enabled ? 'Enabled' : 'Disabled');
            updateTextContent(configLlmSecurity, data.llmSecurity.enabled ? 'Enabled' : 'Disabled');

        } catch (error) {
            console.error('Error fetching config summary:', error);
            updateTextContent(configAuthEnabled, 'Error');
            updateTextContent(configPermissionsPolicy, 'Error');
            updateTextContent(configHotReload, 'Error');
            updateTextContent(configCaching, 'Error');
            updateTextContent(configLlmSecurity, 'Error');
        }
    }

    // Function to fetch and display Dashboard Metrics
    async function fetchMetrics() {
        try {
            const response = await fetch('/api/metrics');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();

            // --- System Metrics ---
            updateTextContent(sysHostname, data.system.hostname || 'N/A');
            updateTextContent(sysOsType, data.system.osType || 'N/A');
            updateTextContent(sysArch, data.system.architecture || 'N/A');
            updateTextContent(sysCpuModel, data.system.cpus[0]?.model || 'N/A'); // Display first CPU model
            updateTextContent(sysTotalMem, `${(data.system.totalMemoryMB / 1024).toFixed(2)} GB`);
            updateTextContent(sysFreeMem, `${(data.system.freeMemoryMB / 1024).toFixed(2)} GB`);
            updateTextContent(sysLoadAvg, `${data.system.loadAverage[0].toFixed(2)}, ${data.system.loadAverage[1].toFixed(2)}, ${data.system.loadAverage[2].toFixed(2)}`);

            // --- Tool Execution Metrics ---
            updateTextContent(toolTotalCalls, data.toolExecution.totalToolCalls?.toString() || '0');
            updateTextContent(toolSuccessCalls, data.toolExecution.successfulCalls?.toString() || '0');
            updateTextContent(toolFailedCalls, data.toolExecution.failedCalls?.toString() || '0');
            updateTextContent(toolAvgDuration, `${data.toolExecution.avgExecutionTimeMs?.toFixed(2)} ms`);
            updateTextContent(toolSuccessRate, `${data.toolExecution.successRate?.toFixed(2)}%`);
            
            toolRecentlyExecuted.innerHTML = ''; // Clear previous list
            if (data.toolExecution.recentlyExecuted && data.toolExecution.recentlyExecuted.length > 0) {
                data.toolExecution.recentlyExecuted.forEach(exec => {
                    const li = document.createElement('li');
                    li.className = `text-gray-400 ${exec.success ? 'text-green-400' : 'text-red-400'}`;
                    li.textContent = `${exec.toolName} (${exec.durationMs.toFixed(2)}ms, ${exec.success ? 'Success' : 'Failed'})`;
                    toolRecentlyExecuted.appendChild(li);
                });
            } else {
                const li = document.createElement('li');
                li.className = 'text-gray-500';
                li.textContent = 'No recent executions.';
                toolRecentlyExecuted.appendChild(li);
            }

            // --- Cache Metrics ---
            updateTextContent(cacheEnabled, data.cache.enabled ? 'Enabled' : 'Disabled');
            updateTextContent(cacheTotalRequests, data.cache.totalRequests?.toString() || '0');
            updateTextContent(cacheHits, data.cache.hits?.toString() || '0');
            updateTextContent(cacheMisses, data.cache.misses?.toString() || '0');
            updateTextContent(cacheHitRate, `${data.cache.hitRate?.toFixed(2)}%`);
            updateTextContent(cacheCurrentSize, data.cache.size?.toString() || '0');
            updateTextContent(cacheMaxSize, data.cache.maxSize?.toString() || '0');

        } catch (error) {
            console.error('Error fetching metrics:', error);
            // Update all metric spans to "Error"
            const metricSpans = document.querySelectorAll('#system-metrics span, #tool-metrics span, #cache-metrics span');
            metricSpans.forEach(span => updateTextContent(span, 'Error'));
        }
    }


    // Function to start real-time log streaming
    function startLogStream() {
        const eventSource = new EventSource('/api/logs/stream');

        eventSource.onmessage = (event) => {
            const logData = JSON.parse(event.data);
            const timestamp = new Date(logData.timestamp).toLocaleTimeString();
            const levelColor = (level) => {
                switch (level) {
                    case 'error': return 'text-red-400';
                    case 'warn': return 'text-yellow-400';
                    case 'info': return 'text-blue-300';
                    case 'debug': return 'text-gray-400';
                    default: return 'text-gray-300';
                }
            };
            const logEntry = document.createElement('div');
            logEntry.className = `text-sm font-mono ${levelColor(logData.level)}`;
            logEntry.innerHTML = `<span>[${timestamp}]</span> <span class="uppercase font-bold">${logData.level}</span>: ${logData.message}`;
            logContent.appendChild(logEntry);
            // Auto-scroll to bottom
            logContent.scrollTop = logContent.scrollHeight;
        };

        eventSource.onerror = (error) => {
            console.error('EventSource failed:', error);
            eventSource.close();
            // Attempt to reconnect after a delay
            setTimeout(startLogStream, 5000);
        };

        eventSource.onopen = () => {
            console.log('EventSource connected to log stream.');
        };
    }


    // Initial load and refresh intervals
    fetchStatus();
    fetchProcesses();
    fetchConfigSummary();
    fetchMetrics(); // Fetch metrics initially
    startLogStream(); // Start log streaming

    setInterval(fetchStatus, 5000);
    setInterval(fetchProcesses, 5000);
    setInterval(fetchConfigSummary, 10000); // Refresh config less frequently
    setInterval(fetchMetrics, 5000); // Refresh metrics every 5 seconds
});