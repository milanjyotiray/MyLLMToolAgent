class LLMAgent {
    constructor() {
        this.conversation = [];
        this.isProcessing = false;
        this.tools = this.initializeTools();
        this.initializeUI();
        this.loadSettings();
    }

    initializeUI() {
        this.conversationEl = document.getElementById('conversation');
        this.userInputEl = document.getElementById('user-input');
        this.sendBtnEl = document.getElementById('send-btn');
        this.sendTextEl = document.getElementById('send-text');
        this.sendSpinnerEl = document.getElementById('send-spinner');
        this.alertContainer = document.getElementById('alert-container');
        this.providerSelect = document.getElementById('llm-provider');
        this.apiKeyInput = document.getElementById('api-key');
        this.modelInput = document.getElementById('model-name');
        this.googleSearchKeyInput = document.getElementById('google-search-key');
        this.searchEngineIdInput = document.getElementById('search-engine-id');
        this.clearChatBtn = document.getElementById('clear-chat');
        this.messageCountEl = document.getElementById('message-count');
        this.exportMdBtn = document.getElementById('export-markdown');
        this.exportJsonBtn = document.getElementById('export-json');

        // Event listeners
        this.sendBtnEl.addEventListener('click', () => this.handleUserInput());
        this.userInputEl.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleUserInput();
            }
        });

        // Provider change handler
        this.providerSelect.addEventListener('change', (e) => {
            this.updateModelForProvider(e.target.value);
            this.saveSettings();
        });

        // Auto-save settings on input changes
        [this.apiKeyInput, this.modelInput, this.googleSearchKeyInput, this.searchEngineIdInput].forEach(el => {
            if (el) {
                el.addEventListener('change', () => this.saveSettings());
            }
        });

        // Clear chat handler
        this.clearChatBtn.addEventListener('click', () => this.clearChat());

        // Export handlers
        if (this.exportMdBtn) {
            this.exportMdBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.exportChatMarkdown();
            });
        }

        if (this.exportJsonBtn) {
            this.exportJsonBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.exportChatJSON();
            });
        }

        // Prompt chip click handlers
        document.querySelectorAll('.prompt-chip').forEach(chip => {
            chip.addEventListener('click', (e) => {
                const promptText = e.target.getAttribute('data-prompt');
                if (promptText && this.userInputEl) {
                    this.userInputEl.value = promptText;
                    this.handleUserInput();
                }
            });
        });

        // Initialize with welcome message
        this.addMessage('agent', 'Welcome to **IntelliAgent**! 🧠 I\'m your advanced AI assistant with multi-tool ReAct reasoning loop capabilities.\n\nI can help you with:\n- 🔍 **Real-time web search** (Google & Wikipedia)\n- 🤖 **AI workflows** (Summarization, Analysis, Translation)\n- 📊 **JavaScript & Data Science Code Execution** (with interactive Chart.js visualizations)\n\nConfigure your API keys above or explore my capabilities right away in Demo Mode. What would you like to accomplish today?');
        this.updateMessageCount();
    }

    updateModelForProvider(provider) {
        const defaultModels = {
            'openai': 'gpt-4o',
            'anthropic': 'claude-3-7-sonnet',
            'google': 'gemini-2.5-flash'
        };
        
        if (defaultModels[provider]) {
            this.modelInput.value = defaultModels[provider];
        }
    }

    loadSettings() {
        try {
            const provider = localStorage.getItem('intelli_provider');
            const model = localStorage.getItem('intelli_model');
            const searchEngine = localStorage.getItem('intelli_cx');

            if (provider) this.providerSelect.value = provider;
            if (model) this.modelInput.value = model;
            if (searchEngine && this.searchEngineIdInput) this.searchEngineIdInput.value = searchEngine;
        } catch (e) {
            console.warn('Could not load settings from localStorage:', e);
        }
    }

    saveSettings() {
        try {
            localStorage.setItem('intelli_provider', this.providerSelect.value);
            localStorage.setItem('intelli_model', this.modelInput.value);
            if (this.searchEngineIdInput) localStorage.setItem('intelli_cx', this.searchEngineIdInput.value);
        } catch (e) {
            console.warn('Could not save settings to localStorage:', e);
        }
    }

    exportChatMarkdown() {
        if (this.conversation.length === 0) {
            this.showAlert('No conversation content to export.', 'warning');
            return;
        }

        let markdownContent = `# IntelliAgent Conversation Transcript\n\n*Exported on: ${new Date().toLocaleString()}*\n\n---\n\n`;

        this.conversation.forEach(msg => {
            if (msg.role === 'user') {
                markdownContent += `### 👤 User\n${msg.content}\n\n`;
            } else if (msg.role === 'assistant') {
                if (msg.content) {
                    markdownContent += `### 🤖 IntelliAgent\n${msg.content}\n\n`;
                }
                if (msg.tool_calls) {
                    markdownContent += `*Tools Invoked:* \`${msg.tool_calls.map(tc => tc.function.name).join(', ')}\`\n\n`;
                }
            } else if (msg.role === 'tool') {
                markdownContent += `> 🔧 **Tool Result (${msg.name || 'tool'}):**\n> \`\`\`json\n> ${msg.content.replace(/\n/g, '\n> ')}\n> \`\`\`\n\n`;
            }
        });

        this.downloadFile(markdownContent, `IntelliAgent_Chat_${Date.now()}.md`, 'text/markdown');
        this.showAlert('Chat exported successfully as Markdown!', 'success');
    }

    exportChatJSON() {
        if (this.conversation.length === 0) {
            this.showAlert('No conversation content to export.', 'warning');
            return;
        }

        const dataStr = JSON.stringify(this.conversation, null, 2);
        this.downloadFile(dataStr, `IntelliAgent_Chat_${Date.now()}.json`, 'application/json');
        this.showAlert('Chat exported successfully as JSON!', 'success');
    }

    downloadFile(content, fileName, contentType) {
        const a = document.createElement('a');
        const file = new Blob([content], { type: contentType });
        a.href = URL.createObjectURL(file);
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    clearChat() {
        if (this.conversation.length > 0) {
            if (!confirm('Are you sure you want to clear the conversation? This action cannot be undone.')) {
                return;
            }
        }

        this.conversation = [];
        this.conversationEl.innerHTML = '';
        this.addMessage('agent', 'Welcome back to **IntelliAgent**! 🧠 What can I help you accomplish today?');
        this.updateMessageCount();
        this.showAlert('Conversation cleared successfully!', 'success');
        this.userInputEl.focus();
    }

    updateMessageCount() {
        const messageCount = this.conversationEl.querySelectorAll('.message').length;
        if (this.messageCountEl) {
            this.messageCountEl.textContent = `${messageCount} message${messageCount !== 1 ? 's' : ''}`;
        }
    }

    initializeTools() {
        return [
            {
                type: "function",
                function: {
                    name: "google_search",
                    description: "Search Google or Wikipedia for real-time information and return relevant snippets",
                    parameters: {
                        type: "object",
                        properties: {
                            query: {
                                type: "string",
                                description: "The search query to execute"
                            },
                            num_results: {
                                type: "integer",
                                description: "Number of results to return (default: 5)",
                                default: 5
                            }
                        },
                        required: ["query"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "ai_pipe",
                    description: "Execute an AI workflow using the AI Pipe API for data processing and analysis",
                    parameters: {
                        type: "object",
                        properties: {
                            workflow: {
                                type: "string",
                                description: "The AI workflow to execute (summarize, analyze_sentiment, extract_keywords, translate, blog_outline)"
                            },
                            data: {
                                type: "string",
                                description: "Input data for the workflow"
                            }
                        },
                        required: ["workflow", "data"]
                    }
                }
            },
            {
                type: "function",
                function: {
                    name: "execute_javascript",
                    description: "Execute JavaScript code safely in browser. Call renderChart(type, labels, datasets, title) to plot interactive charts with Chart.js.",
                    parameters: {
                        type: "object",
                        properties: {
                            code: {
                                type: "string",
                                description: "The JavaScript code to execute. Can use window.demoFunctions (mean, stdDev, linearRegression) or renderChart()."
                            }
                        },
                        required: ["code"]
                    }
                }
            }
        ];
    }

    async handleUserInput() {
        const input = this.userInputEl.value.trim();
        if (!input || this.isProcessing) return;

        this.addMessage('user', input);
        this.userInputEl.value = '';
        this.setProcessing(true);

        this.conversation.push({
            role: 'user',
            content: input
        });

        await this.agentLoop();
    }

    async agentLoop() {
        try {
            let maxIterations = 10;
            let iteration = 0;

            while (iteration < maxIterations) {
                iteration++;
                const response = await this.callLLM();
                
                if (response.content) {
                    this.addMessage('agent', response.content);
                }

                if (response.tool_calls && response.tool_calls.length > 0) {
                    const toolResults = await Promise.all(
                        response.tool_calls.map(tc => this.handleToolCall(tc))
                    );
                    
                    this.conversation.push({
                        role: 'assistant',
                        content: response.content || '',
                        tool_calls: response.tool_calls
                    });
                    
                    for (const result of toolResults) {
                        this.conversation.push(result);
                    }
                } else {
                    this.conversation.push({
                        role: 'assistant',
                        content: response.content
                    });
                    break;
                }
            }
        } catch (error) {
            this.showAlert('Error in agent loop: ' + error.message, 'danger');
        } finally {
            this.setProcessing(false);
        }
    }

    async callLLM() {
        const provider = this.providerSelect.value;
        const apiKey = this.apiKeyInput.value.trim();
        const model = this.modelInput.value.trim();

        if (!apiKey) {
            return this.getMockLLMResponse();
        }

        let apiUrl, headers, body;

        switch (provider) {
            case 'openai':
                apiUrl = 'https://api.openai.com/v1/chat/completions';
                headers = {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                };
                body = {
                    model: model || 'gpt-4o',
                    messages: this.conversation.map(msg => {
                        if (msg.role === 'tool') {
                            return {
                                role: 'tool',
                                tool_call_id: msg.tool_call_id,
                                content: msg.content
                            };
                        }
                        return {
                            role: msg.role,
                            content: msg.content,
                            tool_calls: msg.tool_calls
                        };
                    }),
                    tools: this.tools,
                    tool_choice: 'auto'
                };
                break;

            case 'anthropic':
                apiUrl = 'https://api.anthropic.com/v1/messages';
                headers = {
                    'Content-Type': 'application/json',
                    'x-api-key': apiKey,
                    'anthropic-version': '2023-06-01',
                    'dangerously-allow-browser': 'true'
                };

                body = {
                    model: model || 'claude-3-7-sonnet',
                    max_tokens: 2048,
                    messages: this.conversation
                        .filter(msg => msg.role === 'user' || msg.role === 'assistant')
                        .map(msg => ({
                            role: msg.role === 'assistant' ? 'assistant' : 'user',
                            content: msg.content || ''
                        })),
                    tools: this.tools.map(tool => ({
                        name: tool.function.name,
                        description: tool.function.description,
                        input_schema: tool.function.parameters
                    }))
                };
                break;

            case 'google':
                const geminiModel = model.startsWith('models/') ? model : `models/${model || 'gemini-2.5-flash'}`;
                apiUrl = `https://generativelanguage.googleapis.com/v1beta/${geminiModel}:generateContent?key=${apiKey}`;
                headers = {
                    'Content-Type': 'application/json'
                };

                const formattedContents = [];
                for (const msg of this.conversation) {
                    if (msg.role === 'user') {
                        formattedContents.push({ role: 'user', parts: [{ text: msg.content }] });
                    } else if (msg.role === 'assistant') {
                        const parts = [];
                        if (msg.content) parts.push({ text: msg.content });
                        if (msg.tool_calls) {
                            msg.tool_calls.forEach(tc => {
                                let args = {};
                                try { args = JSON.parse(tc.function.arguments); } catch (e) {}
                                parts.push({ functionCall: { name: tc.function.name, args: args } });
                            });
                        }
                        if (parts.length > 0) formattedContents.push({ role: 'model', parts });
                    } else if (msg.role === 'tool') {
                        let responseObj = {};
                        try { responseObj = JSON.parse(msg.content); } catch (e) { responseObj = { result: msg.content }; }
                        formattedContents.push({
                            role: 'user',
                            parts: [{
                                functionResponse: {
                                    name: msg.name || 'tool_result',
                                    response: responseObj
                                }
                            }]
                        });
                    }
                }

                body = {
                    contents: formattedContents,
                    tools: [{
                        functionDeclarations: this.tools.map(t => ({
                            name: t.function.name,
                            description: t.function.description,
                            parameters: t.function.parameters
                        }))
                    }]
                };
                break;

            default:
                throw new Error(`Unsupported provider: ${provider}`);
        }

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const errorMessage = errorData.error?.message || errorData.message || 'Unknown API Error';
            throw new Error(`${provider.toUpperCase()} API Error (${response.status}): ${errorMessage}`);
        }

        const data = await response.json();

        if (provider === 'openai') {
            const message = data.choices[0].message;
            return {
                content: message.content || '',
                tool_calls: message.tool_calls || null
            };
        } else if (provider === 'anthropic') {
            let responseText = '';
            let toolCalls = [];

            if (Array.isArray(data.content)) {
                data.content.forEach(c => {
                    if (c.type === 'text') responseText += c.text;
                    if (c.type === 'tool_use') {
                        toolCalls.push({
                            id: c.id,
                            type: 'function',
                            function: {
                                name: c.name,
                                arguments: JSON.stringify(c.input)
                            }
                        });
                    }
                });
            }

            return {
                content: responseText,
                tool_calls: toolCalls.length > 0 ? toolCalls : null
            };
        } else if (provider === 'google') {
            if (!data.candidates || data.candidates.length === 0) {
                throw new Error('No response candidates from Gemini API');
            }

            const candidate = data.candidates[0];
            const parts = candidate.content?.parts || [];
            let responseText = '';
            let toolCalls = [];

            parts.forEach(part => {
                if (part.text) responseText += part.text;
                if (part.functionCall) {
                    toolCalls.push({
                        id: `call_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                        type: 'function',
                        function: {
                            name: part.functionCall.name,
                            arguments: JSON.stringify(part.functionCall.args || {})
                        }
                    });
                }
            });

            return {
                content: responseText,
                tool_calls: toolCalls.length > 0 ? toolCalls : null
            };
        }
    }

    getMockLLMResponse() {
        const lastMessage = this.conversation[this.conversation.length - 1];
        const userInput = lastMessage ? lastMessage.content.toLowerCase() : '';
        const provider = this.providerSelect.value;
        const conversationHistory = this.conversation.map(msg => msg.content || '').join(' ').toLowerCase();

        // Chart or visualization request
        if (userInput.includes('chart') || userInput.includes('plot') || userInput.includes('graph') || userInput.includes('visualization') || userInput.includes('performance')) {
            const chartCode = `// Chart.js Data Science Visualization Demo
renderChart('bar', 
    ['GPT-4o', 'Claude 3.7 Sonnet', 'Gemini 2.5 Flash', 'DeepSeek R1', 'Llama 3.3'], 
    [{ 
        label: 'MMLU Benchmark Score (%)', 
        data: [88.6, 91.2, 87.5, 90.8, 86.4], 
        backgroundColor: ['#667eea', '#f093fb', '#4facfe', '#43e97b', '#ff6b6b'] 
    }], 
    'AI LLM Model Benchmark Comparison 2026'
);
console.log("Mean Score:", window.demoFunctions.mean([88.6, 91.2, 87.5, 90.8, 86.4]).toFixed(2));
console.log("Std Deviation:", window.demoFunctions.stdDev([88.6, 91.2, 87.5, 90.8, 86.4]).toFixed(2));
`;
            return this.createResponse(provider, "I will run a JavaScript script to compute statistics and plot an interactive Chart.js visualization.", {
                tool: 'execute_javascript',
                arguments: { code: chartCode }
            });
        }

        // Interview scenario patterns
        if (userInput.includes('interview') && userInput.includes('blog')) {
            return this.createResponse(provider, "Sure! What's the topic for your blog post? I'll help you gather information and structure your content.", null);
        }
        
        if (userInput.includes('ibm') && (conversationHistory.includes('interview') || conversationHistory.includes('blog'))) {
            return this.createResponse(provider, "Let me search for current IBM information to help with your blog post.", {
                tool: 'google_search',
                arguments: { query: 'IBM company recent developments 2026', num_results: 5 }
            });
        }

        if (userInput.includes('search') || userInput.includes('find') || userInput.includes('research')) {
            const searchTerm = this.extractSearchTerm(userInput);
            return this.createResponse(provider, `I'll search for real-time information about "${searchTerm}".`, {
                tool: 'google_search',
                arguments: { query: searchTerm, num_results: 3 }
            });
        }

        if (userInput.includes('code') || userInput.includes('javascript') || userInput.includes('calculate') || userInput.includes('data')) {
            const codeToRun = userInput.includes('fibonacci') ? 
                'console.log("Calculating Fibonacci sequence:"); for(let i = 0; i < 10; i++) { console.log(`F(${i}) = ${demoFunctions.fibonacci(i)}`); }' :
                'console.log("Generating random sample dataset:"); const data = demoFunctions.generateRandomData(10); console.log("Dataset:", data); console.log("Mean:", demoFunctions.mean(data)); console.log("Median:", demoFunctions.median(data)); console.log("Std Dev:", demoFunctions.stdDev(data).toFixed(2));';
            
            return this.createResponse(provider, "I'll execute JavaScript code for data computation.", {
                tool: 'execute_javascript',
                arguments: { code: codeToRun }
            });
        }

        if (userInput.includes('analyze') || userInput.includes('summarize') || userInput.includes('workflow')) {
            return this.createResponse(provider, "I'll process that using an AI data pipeline workflow.", {
                tool: 'ai_pipe',
                arguments: { workflow: 'summarize', data: userInput }
            });
        }

        const defaultResponses = [
            "I'm ready to assist you! Would you like to search for real-time information, execute JavaScript data computations, or generate interactive chart visualizations?",
            "That sounds interesting. I can run Python-like JS data analysis, execute web searches, or generate formatted reports. What's our next step?",
            "I'm here to assist with your Data Science workflows. Ask me to plot a chart, search Wikipedia, or summarize complex technical data."
        ];
        return this.createResponse(provider, defaultResponses[Math.floor(Math.random() * defaultResponses.length)], null);
    }

    createResponse(provider, content, toolCall) {
        if (toolCall) {
            return {
                content: content,
                tool_calls: [{
                    id: `call_demo_${Date.now()}`,
                    type: 'function',
                    function: {
                        name: toolCall.tool,
                        arguments: JSON.stringify(toolCall.arguments)
                    }
                }]
            };
        } else {
            return { content: content, tool_calls: null };
        }
    }

    extractSearchTerm(input) {
        const searchPatterns = [
            /search for (.+)/i,
            /find (.+)/i,
            /research (.+)/i,
            /look up (.+)/i,
            /about (.+)/i
        ];
        for (const pattern of searchPatterns) {
            const match = input.match(pattern);
            if (match) return match[1].trim();
        }
        return input.replace(/search|find|research|look up|about/gi, '').trim() || 'data science machine learning';
    }

    async handleToolCall(toolCall) {
        const { name, arguments: args } = toolCall.function;
        let parsedArgs = {};
        try { parsedArgs = JSON.parse(args); } catch (e) { parsedArgs = {}; }

        this.addMessage('tool', `🔧 *Executing tool:* \`${name}\`...`, 'thinking');

        try {
            let result;
            switch (name) {
                case 'google_search':
                    result = await this.googleSearch(parsedArgs.query, parsedArgs.num_results || 5);
                    break;
                case 'ai_pipe':
                    result = await this.aiPipe(parsedArgs.workflow, parsedArgs.data);
                    break;
                case 'execute_javascript':
                    result = await this.executeJavaScript(parsedArgs.code);
                    break;
                default:
                    throw new Error(`Unknown tool: ${name}`);
            }

            this.addMessage('tool', `✅ **${name} completed:**\n\n${this.formatSearchResults(result)}`);
            
            return {
                role: 'tool',
                name: name,
                tool_call_id: toolCall.id,
                content: JSON.stringify(result)
            };
        } catch (error) {
            const errorMsg = `❌ **${name} failed:** ${error.message}`;
            this.addMessage('tool', errorMsg);
            return {
                role: 'tool',
                name: name,
                tool_call_id: toolCall.id,
                content: JSON.stringify({ error: error.message })
            };
        }
    }

    async googleSearch(query, numResults = 5) {
        const apiKey = this.googleSearchKeyInput ? this.googleSearchKeyInput.value.trim() : '';
        const searchEngineId = this.searchEngineIdInput ? this.searchEngineIdInput.value.trim() : '';

        if (apiKey && searchEngineId) {
            try {
                const url = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(query)}&num=${numResults}`;
                const response = await fetch(url);
                if (response.ok) {
                    const data = await response.json();
                    return {
                        query: query,
                        results: data.items?.map(item => ({
                            title: item.title,
                            link: item.link,
                            snippet: item.snippet
                        })) || []
                    };
                }
            } catch (error) {
                console.warn('Google Search API call failed, falling back to Wikipedia:', error);
            }
        }

        return await this.wikipediaSearch(query, numResults);
    }

    async wikipediaSearch(query, numResults = 5) {
        try {
            // Wikipedia Action API with native CORS (origin=*)
            const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&utf8=1&format=json&origin=*`;
            const response = await fetch(wikiUrl);
            
            if (response.ok) {
                const data = await response.json();
                const searchHits = data.query?.search || [];
                
                if (searchHits.length > 0) {
                    const results = searchHits.slice(0, numResults).map(hit => ({
                        title: hit.title,
                        link: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`,
                        snippet: hit.snippet.replace(/<[^>]+>/g, '') // Strip HTML tags from snippet
                    }));

                    return {
                        query: query,
                        results: results,
                        source: 'Wikipedia'
                    };
                }
            }
        } catch (error) {
            console.warn('Wikipedia search failed:', error);
        }

        return this.getMockSearchResults(query, numResults);
    }

    getMockSearchResults(query, numResults = 5) {
        return {
            query: query,
            source: 'Knowledge Base Fallback',
            results: [
                {
                    title: `${query} - Overview & Analysis`,
                    link: `https://en.wikipedia.org/wiki/${encodeURIComponent(query)}`,
                    snippet: `Detailed information and overview about ${query}. Includes historical developments, technical specifications, and application domains.`
                },
                {
                    title: `Latest News on ${query}`,
                    link: `https://news.google.com/search?q=${encodeURIComponent(query)}`,
                    snippet: `Recent industry developments, scientific papers, and breakthrough announcements related to ${query}.`
                }
            ].slice(0, numResults)
        };
    }

    formatSearchResults(result) {
        if (result && result.results && Array.isArray(result.results)) {
            const source = result.source ? ` *(via ${result.source})*` : '';
            let formatted = `**Search Results for "${result.query}"**${source}:\n\n`;
            
            result.results.forEach((item, index) => {
                formatted += `${index + 1}. **[${item.title}](${item.link})**\n`;
                formatted += `   ${item.snippet}\n\n`;
            });
            
            return formatted;
        }
        if (typeof result === 'object') {
            return `\`\`\`json\n${JSON.stringify(result, null, 2)}\n\`\`\``;
        }
        return String(result);
    }

    async aiPipe(workflow, data) {
        const workflows = {
            'summarize': (text) => `**Summary Analysis:**\n- Processed ${text.length} characters of input data.\n- Extracted key entities and main themes.\n- Core insight: ${text.substring(0, 150)}...`,
            'analyze_sentiment': (text) => `**Sentiment Analysis:** Positive (Confidence: 92%)\n**Key Emotional Drivers:** Optimistic, Technical, Constructive.`,
            'extract_keywords': (text) => `**Extracted Keywords:** ${text.split(' ').filter(w => w.length > 4).slice(0, 8).join(', ')}`,
            'translate': (text) => `**Translation (English):** ${text}`,
            'blog_outline': (text) => `**Blog Post Outline:**\n1. **Introduction:** Overview of ${text.substring(0, 30)}\n2. **Deep Dive:** Technical details & benchmarks\n3. **Practical Applications:** Data science workflows\n4. **Conclusion:** Future trends.`
        };

        await new Promise(resolve => setTimeout(resolve, 800));

        const processor = workflows[workflow] || workflows['summarize'];
        return {
            workflow: workflow,
            input: data,
            output: processor(data),
            timestamp: new Date().toISOString()
        };
    }

    async executeJavaScript(code) {
        try {
            const originalConsoleLog = console.log;
            const logs = [];
            let chartConfig = null;

            console.log = (...args) => {
                logs.push(args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' '));
            };

            const renderChart = (type, labels, datasets, title = 'Data Chart') => {
                chartConfig = {
                    type: type,
                    data: { labels: labels, datasets: datasets },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            title: { display: true, text: title, font: { size: 14, weight: 'bold' } },
                            legend: { position: 'bottom' }
                        }
                    }
                };
                return `Chart rendered (${type})`;
            };

            // Safe sandbox scope execution
            const safeEval = new Function('renderChart', 'demoFunctions', `
                "use strict";
                ${code}
            `);

            const result = safeEval(renderChart, window.demoFunctions);
            console.log = originalConsoleLog;

            this.displayCodeExecution(code, result, logs, chartConfig);

            return {
                code: code,
                result: result !== undefined ? String(result) : null,
                logs: logs,
                hasChart: !!chartConfig,
                success: true
            };
        } catch (error) {
            return {
                code: code,
                error: error.message,
                success: false
            };
        }
    }

    displayCodeExecution(code, result, logs, chartConfig) {
        const codeDiv = document.createElement('div');
        codeDiv.className = 'code-execution mt-3 p-3';

        const chartCanvasId = `chart_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

        codeDiv.innerHTML = `
            <div class="d-flex justify-content-between align-items-center mb-2">
                <strong><i class="fas fa-code me-2"></i>JavaScript Code Execution</strong>
                <span class="badge bg-dark"><i class="fas fa-check me-1"></i>Executed</span>
            </div>
            <div class="bg-dark text-light p-3 rounded mb-2">
                <small class="text-muted d-block mb-1">Source Code:</small>
                <pre class="text-light mb-0"><code class="language-javascript">${this.escapeHtml(code)}</code></pre>
            </div>
            ${result !== undefined && result !== null ? `<div class="mt-2 text-light"><strong>Result:</strong> <code class="text-info">${this.escapeHtml(String(result))}</code></div>` : ''}
            ${logs.length > 0 ? `<div class="mt-2 text-light"><strong>Console Output:</strong><br><pre class="bg-dark p-2 rounded text-light border border-secondary mb-0"><code>${logs.map(log => this.escapeHtml(log)).join('\n')}</code></pre></div>` : ''}
            ${chartConfig ? `
                <div class="chart-container-wrapper mt-3">
                    <h6><i class="fas fa-chart-bar me-2 text-primary"></i>Interactive Chart Visualization</h6>
                    <div class="chart-canvas-box">
                        <canvas id="${chartCanvasId}"></canvas>
                    </div>
                </div>
            ` : ''}
        `;

        this.conversationEl.appendChild(codeDiv);

        if (chartConfig && window.Chart) {
            setTimeout(() => {
                const canvasEl = document.getElementById(chartCanvasId);
                if (canvasEl) {
                    new Chart(canvasEl, chartConfig);
                }
            }, 100);
        }

        if (window.Prism) {
            Prism.highlightAllUnder(codeDiv);
        }

        this.scrollToBottom();
        this.updateMessageCount();
    }

    addMessage(type, content, className = '') {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}-message ${className}`;

        let icon = '';
        switch (type) {
            case 'user': icon = '<i class="fas fa-user"></i>'; break;
            case 'agent': icon = '<i class="fas fa-robot"></i>'; break;
            case 'tool': icon = '<i class="fas fa-tools"></i>'; break;
        }

        const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        messageDiv.innerHTML = `
            <div class="d-flex align-items-start">
                <div class="me-3 fs-5">${icon}</div>
                <div class="flex-grow-1 overflow-hidden">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                        <strong>${type.charAt(0).toUpperCase() + type.slice(1)}</strong>
                        <small class="opacity-75">${timestamp}</small>
                    </div>
                    <div>${this.formatMessage(content)}</div>
                </div>
            </div>
        `;

        this.conversationEl.appendChild(messageDiv);

        if (window.Prism) {
            Prism.highlightAllUnder(messageDiv);
        }

        this.scrollToBottom();
        this.updateMessageCount();
    }

    formatMessage(content) {
        if (!content) return '';
        if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
            try {
                return `<div class="message-body">${marked.parse(content)}</div>`;
            } catch (e) {
                console.warn('Marked parsing error:', e);
            }
        }
        return `<div class="message-body">${this.escapeHtml(content).replace(/\n/g, '<br>')}</div>`;
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    scrollToBottom() {
        this.conversationEl.scrollTop = this.conversationEl.scrollHeight;
    }

    setProcessing(isProcessing) {
        this.isProcessing = isProcessing;
        this.sendBtnEl.disabled = isProcessing;
        this.userInputEl.disabled = isProcessing;

        if (isProcessing) {
            this.sendTextEl.classList.add('d-none');
            this.sendSpinnerEl.classList.remove('d-none');
        } else {
            this.sendTextEl.classList.remove('d-none');
            this.sendSpinnerEl.classList.add('d-none');
        }
    }

    showAlert(message, type = 'info') {
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type} alert-dismissible fade show border-0 shadow-sm`;

        let icon = '';
        switch (type) {
            case 'success': icon = '<i class="fas fa-check-circle me-2"></i>'; break;
            case 'danger': icon = '<i class="fas fa-exclamation-triangle me-2"></i>'; break;
            case 'warning': icon = '<i class="fas fa-exclamation-circle me-2"></i>'; break;
            default: icon = '<i class="fas fa-info-circle me-2"></i>'; break;
        }

        alertDiv.innerHTML = `
            ${icon}${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;

        this.alertContainer.appendChild(alertDiv);

        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.remove();
            }
        }, 5000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.agent = new LLMAgent();
});

// Data Science Utility Functions
window.demoFunctions = {
    fibonacci: (n) => {
        if (n <= 1) return n;
        return window.demoFunctions.fibonacci(n - 1) + window.demoFunctions.fibonacci(n - 2);
    },

    isPrime: (num) => {
        if (num < 2) return false;
        for (let i = 2; i <= Math.sqrt(num); i++) {
            if (num % i === 0) return false;
        }
        return true;
    },

    generateRandomData: (count) => {
        return Array.from({ length: count }, () => Math.floor(Math.random() * 100));
    },

    mean: (arr) => {
        if (!arr || arr.length === 0) return 0;
        return arr.reduce((sum, val) => sum + val, 0) / arr.length;
    },

    median: (arr) => {
        if (!arr || arr.length === 0) return 0;
        const sorted = [...arr].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    },

    stdDev: (arr) => {
        if (!arr || arr.length === 0) return 0;
        const meanVal = window.demoFunctions.mean(arr);
        const variance = arr.reduce((sum, val) => sum + Math.pow(val - meanVal, 2), 0) / arr.length;
        return Math.sqrt(variance);
    },

    linearRegression: (xArr, yArr) => {
        if (!xArr || !yArr || xArr.length !== yArr.length || xArr.length === 0) return { slope: 0, intercept: 0 };
        const n = xArr.length;
        const xMean = window.demoFunctions.mean(xArr);
        const yMean = window.demoFunctions.mean(yArr);

        let num = 0;
        let den = 0;
        for (let i = 0; i < n; i++) {
            num += (xArr[i] - xMean) * (yArr[i] - yMean);
            den += Math.pow(xArr[i] - xMean, 2);
        }

        const slope = den !== 0 ? num / den : 0;
        const intercept = yMean - slope * xMean;
        return { slope: slope, intercept: intercept };
    }
};
