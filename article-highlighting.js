(() => {
    // Lightweight syntax highlighting for article shell examples.
    // Add lowercase entries here to promote more product or command names.
    const articleCodeHighlightTokens = new Set([
        'ai badger',
        'badger',
        'pvrlabs',
        'statlite'
    ]);
    const bashKeywords = new Set([
        'case', 'do', 'done', 'elif', 'else', 'esac', 'export', 'fi', 'for',
        'function', 'if', 'in', 'local', 'readonly', 'then', 'until', 'while'
    ]);
    const bashTokenPattern = /#[^\n]*|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\$\{[^}\n]+\}|\$[A-Za-z_][A-Za-z0-9_]*|--?[A-Za-z0-9][A-Za-z0-9._-]*|&&|\|\||[|;]|[A-Za-z_][A-Za-z0-9_-]*/g;

    function bashTokenClass(token) {
        const normalizedToken = token.toLowerCase();

        if (articleCodeHighlightTokens.has(normalizedToken)) {
            return 'code-token-brand';
        }
        if (token.startsWith('#')) {
            return 'code-token-comment';
        }
        if (token.startsWith("'") || token.startsWith('"')) {
            return 'code-token-string';
        }
        if (token.startsWith('$')) {
            return 'code-token-variable';
        }
        if (token.startsWith('-')) {
            return 'code-token-option';
        }
        if (token === '&&' || token === '||' || token === '|' || token === ';') {
            return 'code-token-operator';
        }
        if (bashKeywords.has(normalizedToken)) {
            return 'code-token-keyword';
        }
        return '';
    }

    document.querySelectorAll('.article-body pre[data-lang="bash"] > code').forEach(codeBlock => {
        const source = codeBlock.textContent;
        const highlightedCode = document.createDocumentFragment();
        let sourceIndex = 0;

        for (const match of source.matchAll(bashTokenPattern)) {
            const token = match[0];
            const tokenIndex = match.index;

            if (tokenIndex > sourceIndex) {
                highlightedCode.append(source.slice(sourceIndex, tokenIndex));
            }

            const tokenClass = bashTokenClass(token);
            if (tokenClass) {
                const tokenElement = document.createElement('span');
                tokenElement.className = tokenClass;
                tokenElement.textContent = token;
                if (tokenClass === 'code-token-brand') {
                    tokenElement.dataset.highlight = token.toLowerCase();
                }
                highlightedCode.append(tokenElement);
            } else {
                highlightedCode.append(token);
            }

            sourceIndex = tokenIndex + token.length;
        }

        highlightedCode.append(source.slice(sourceIndex));
        codeBlock.replaceChildren(highlightedCode);
    });

    const javascriptKeywords = new Set([
        'async', 'await', 'case', 'catch', 'class', 'const', 'else', 'finally',
        'for', 'function', 'if', 'let', 'new', 'of', 'return', 'switch', 'throw',
        'try', 'typeof', 'var', 'while'
    ]);
    const javascriptLiterals = new Set(['false', 'null', 'true', 'undefined']);
    const javascriptOperators = new Set([
        '!', '!=', '!==', '%', '*', '+', '-', '/', '<', '<=', '=', '==', '===',
        '>', '>=', '&&', '||', '++', '--', '=>'
    ]);
    const javascriptTokenPattern = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`|\b(?:true|false|null|undefined)\b|-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?|===|!==|=>|==|!=|>=|<=|\+\+|--|&&|\|\||[\{\}\[\]\(\);,.:?]|[=+\-*\/%!<>]|[A-Za-z_$][A-Za-z0-9_$]*/g;

    function javascriptTokenClass(token) {
        if (token.startsWith('//') || token.startsWith('/*')) {
            return 'code-token-comment';
        }
        if (token.startsWith("'") || token.startsWith('"') || token.startsWith('`')) {
            return 'code-token-string';
        }
        if (javascriptLiterals.has(token)) {
            return 'code-token-literal';
        }
        if (/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(token)) {
            return 'code-token-number';
        }
        if (javascriptOperators.has(token)) {
            return 'code-token-operator';
        }
        if (javascriptKeywords.has(token)) {
            return 'code-token-keyword';
        }
        if (/^[{}[\]();,.:?]$/.test(token)) {
            return 'code-token-punctuation';
        }
        return '';
    }

    document.querySelectorAll('.article-body pre[data-lang="javascript"] > code').forEach(codeBlock => {
        const source = codeBlock.textContent;
        const highlightedCode = document.createDocumentFragment();
        let sourceIndex = 0;

        for (const match of source.matchAll(javascriptTokenPattern)) {
            const token = match[0];
            const tokenIndex = match.index;

            if (tokenIndex > sourceIndex) {
                highlightedCode.append(source.slice(sourceIndex, tokenIndex));
            }

            const tokenClass = javascriptTokenClass(token);
            if (tokenClass) {
                const tokenElement = document.createElement('span');
                tokenElement.className = tokenClass;
                tokenElement.textContent = token;
                highlightedCode.append(tokenElement);
            } else {
                highlightedCode.append(token);
            }

            sourceIndex = tokenIndex + token.length;
        }

        highlightedCode.append(source.slice(sourceIndex));
        codeBlock.replaceChildren(highlightedCode);
    });

    const pythonKeywords = new Set([
        'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue',
        'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global',
        'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass',
        'raise', 'return', 'try', 'while', 'with', 'yield'
    ]);
    const pythonLiterals = new Set(['False', 'None', 'True']);
    const pythonTokenPattern = /#[^\n]*|(?:[rRuUbBfF]{1,2})?(?:'''[\s\S]*?'''|"""[\s\S]*?"""|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|@[A-Za-z_][A-Za-z_0-9]*|\b(?:False|None|True)\b|\b\d+(?:\.\d+)?\b|->|==|!=|>=|<=|\*\*|\/\/|:=|[{}\[\]();,.:]|[=+\-*\/%<>]|[A-Za-z_][A-Za-z_0-9]*/g;

    document.querySelectorAll('.article-body pre[data-lang="python"] > code').forEach(codeBlock => {
        const source = codeBlock.textContent;
        const highlightedCode = document.createDocumentFragment();
        let sourceIndex = 0;

        for (const match of source.matchAll(pythonTokenPattern)) {
            const token = match[0];
            const tokenIndex = match.index;
            let tokenClass = '';

            if (token.startsWith('#')) {
                tokenClass = 'code-token-comment';
            } else if (/^(?:[rRuUbBfF]{1,2})?['"]/.test(token)) {
                tokenClass = 'code-token-string';
            } else if (token.startsWith('@')) {
                tokenClass = 'code-token-keyword';
            } else if (pythonLiterals.has(token)) {
                tokenClass = 'code-token-literal';
            } else if (/^\d/.test(token)) {
                tokenClass = 'code-token-number';
            } else if (pythonKeywords.has(token)) {
                tokenClass = 'code-token-keyword';
            } else if (/^[{}\[\]();,.:]$/.test(token)) {
                tokenClass = 'code-token-punctuation';
            } else if (/^[=+\-*\/%<>!]/.test(token)) {
                tokenClass = 'code-token-operator';
            }

            highlightedCode.append(source.slice(sourceIndex, tokenIndex));
            if (tokenClass) {
                const tokenElement = document.createElement('span');
                tokenElement.className = tokenClass;
                tokenElement.textContent = token;
                highlightedCode.append(tokenElement);
            } else {
                highlightedCode.append(token);
            }
            sourceIndex = tokenIndex + token.length;
        }

        highlightedCode.append(source.slice(sourceIndex));
        codeBlock.replaceChildren(highlightedCode);
    });

    const jsonTokenPattern = /"(?:[^"\\]|\\.)*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}[\],:]/g;

    function jsonTokenClass(token, source, tokenIndex) {
        if (token.startsWith('"')) {
            const restOfSource = source.slice(tokenIndex + token.length);
            return /^\s*:/.test(restOfSource) ? 'code-token-key' : 'code-token-string';
        }
        if (/^(?:true|false|null)$/.test(token)) {
            return 'code-token-literal';
        }
        if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(token)) {
            return 'code-token-number';
        }
        return 'code-token-punctuation';
    }

    document.querySelectorAll('.article-body pre[data-lang="json"] > code').forEach(codeBlock => {
        const source = codeBlock.textContent;
        const highlightedCode = document.createDocumentFragment();
        let sourceIndex = 0;

        for (const match of source.matchAll(jsonTokenPattern)) {
            const token = match[0];
            const tokenIndex = match.index;

            if (tokenIndex > sourceIndex) {
                highlightedCode.append(source.slice(sourceIndex, tokenIndex));
            }

            const tokenElement = document.createElement('span');
            tokenElement.className = jsonTokenClass(token, source, tokenIndex);
            tokenElement.textContent = token;
            highlightedCode.append(tokenElement);
            sourceIndex = tokenIndex + token.length;
        }

        highlightedCode.append(source.slice(sourceIndex));
        codeBlock.replaceChildren(highlightedCode);
    });

    const yamlTokenPattern = /#[^\n]*|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\b(?:true|false|null)\b|\b\d+(?:\.\d+)?\b|^[ \t]*-(?=\s)|[A-Za-z_][A-Za-z0-9_-]*(?=\s*:)|:/gim;

    function yamlTokenClass(token) {
        if (token.startsWith('#')) {
            return 'code-token-comment';
        }
        if (token.startsWith("'") || token.startsWith('"')) {
            return 'code-token-string';
        }
        if (/^(?:true|false|null)$/i.test(token)) {
            return 'code-token-literal';
        }
        if (/^\d+(?:\.\d+)?$/.test(token)) {
            return 'code-token-number';
        }
        if (token === ':' || token.trim() === '-') {
            return 'code-token-punctuation';
        }
        return 'code-token-key';
    }

    document.querySelectorAll('.article-body pre[data-lang="yaml"] > code').forEach(codeBlock => {
        const source = codeBlock.textContent;
        const highlightedCode = document.createDocumentFragment();
        let sourceIndex = 0;

        for (const match of source.matchAll(yamlTokenPattern)) {
            const token = match[0];
            const tokenIndex = match.index;

            if (tokenIndex > sourceIndex) {
                highlightedCode.append(source.slice(sourceIndex, tokenIndex));
            }

            const tokenElement = document.createElement('span');
            tokenElement.className = yamlTokenClass(token);
            tokenElement.textContent = token;
            highlightedCode.append(tokenElement);
            sourceIndex = tokenIndex + token.length;
        }

        highlightedCode.append(source.slice(sourceIndex));
        codeBlock.replaceChildren(highlightedCode);
    });

    // Walk text nodes so a <wbr> used only for narrow-screen wrapping stays put.
    function highlightArticleCode(codeBlock, tokenPattern, classForToken) {
        const highlightedCode = document.createDocumentFragment();

        function appendText(text) {
            tokenPattern.lastIndex = 0;
            let sourceIndex = 0;

            for (const match of text.matchAll(tokenPattern)) {
                const token = match[0];
                const tokenIndex = match.index;

                if (tokenIndex > sourceIndex) {
                    highlightedCode.append(text.slice(sourceIndex, tokenIndex));
                }

                const tokenClass = classForToken(token);
                if (tokenClass) {
                    const tokenElement = document.createElement('span');
                    tokenElement.className = tokenClass;
                    tokenElement.textContent = token;
                    highlightedCode.append(tokenElement);
                } else {
                    highlightedCode.append(token);
                }

                sourceIndex = tokenIndex + token.length;
            }

            highlightedCode.append(text.slice(sourceIndex));
        }

        codeBlock.childNodes.forEach(node => {
            if (node.nodeName === 'WBR') {
                highlightedCode.append(document.createElement('wbr'));
                return;
            }
            appendText(node.textContent);
        });

        codeBlock.replaceChildren(highlightedCode);
    }

    const caddyDirectives = new Set(['metrics', 'per_host', 'reverse_proxy', 'admin', 'tls']);
    const caddyTokenPattern = /#[^\n]*|"(?:[^"\\]|\\.)*"|\{[^{}\s]+\}|[{}]|[^\s{}"#]+/g;

    function caddyTokenClass(token) {
        if (token.startsWith('#')) {
            return 'code-token-comment';
        }
        if (token === '{' || token === '}') {
            return 'code-token-punctuation';
        }
        if (token.startsWith('{')) {
            return 'code-token-variable';
        }
        if (caddyDirectives.has(token)) {
            return 'code-token-keyword';
        }
        if (/^\d+(?:\.\d+)?$/.test(token)) {
            return 'code-token-number';
        }
        return 'code-token-string';
    }

    document.querySelectorAll('.article-body pre[data-lang="caddyfile"] > code').forEach(codeBlock => {
        highlightArticleCode(codeBlock, caddyTokenPattern, caddyTokenClass);
    });

    const xmlTokenPattern = /<!--[\s\S]*?-->|<!DOCTYPE\b|<\/?[A-Za-z_][\w:.-]*|\/?>|[A-Za-z_:][\w:.-]*(?=\s*=)|=|"(?:[^"\n\\]|\\.)*"|'(?:[^'\n\\]|\\.)*'|\b(?:true|false)\b|(?<![\w.-])\d+(?:\.\d+)?\b|[,]/g;

    function xmlTokenClass(token) {
        if (token.startsWith('<!--')) {
            return 'code-token-comment';
        }
        if (token.startsWith('<')) {
            return 'code-token-keyword';
        }
        if (token === '>' || token === '/>' || token === '=' || token === ',') {
            return 'code-token-punctuation';
        }
        if (token.startsWith('"') || token.startsWith("'")) {
            return 'code-token-string';
        }
        if (token === 'true' || token === 'false') {
            return 'code-token-literal';
        }
        if (/^\d/.test(token)) {
            return 'code-token-number';
        }
        return 'code-token-key';
    }

    document.querySelectorAll('.article-body pre[data-lang="xml"] > code').forEach(codeBlock => {
        highlightArticleCode(codeBlock, xmlTokenPattern, xmlTokenClass);
    });

    const javaKeywords = new Set([
        'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char',
        'class', 'continue', 'default', 'do', 'double', 'else', 'enum', 'extends',
        'final', 'finally', 'float', 'for', 'if', 'implements', 'import', 'instanceof',
        'int', 'interface', 'long', 'native', 'new', 'package', 'private', 'protected',
        'public', 'record', 'return', 'short', 'static', 'super', 'switch',
        'synchronized', 'this', 'throw', 'throws', 'transient', 'try', 'var', 'void',
        'volatile', 'while', 'yield'
    ]);
    const javaOperators = new Set([
        '++', '--', '==', '!=', '>=', '<=', '&&', '||', '=', '+', '-', '>', '<', '!'
    ]);
    const javaTokenPattern = /"""[\s\S]*?"""|@[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*|\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"\n\\]|\\.)*"|'(?:[^'\n\\]|\\.)*'|(?<![\w.])\d+(?:\.\d+)?\b|\+\+|--|==|!=|>=|<=|&&|\|\||[{}[\]();,.:]|[=+\-><!]|[A-Za-z_$][A-Za-z0-9_$]*/g;

    function javaTokenClass(token) {
        if (token.startsWith('//') || token.startsWith('/*')) {
            return 'code-token-comment';
        }
        if (token.startsWith('"') || token.startsWith("'")) {
            return 'code-token-string';
        }
        if (/^\d/.test(token)) {
            return 'code-token-number';
        }
        if (javaOperators.has(token)) {
            return 'code-token-operator';
        }
        if (/^(?:true|false|null)$/.test(token)) {
            return 'code-token-literal';
        }
        if (token.startsWith('@') || javaKeywords.has(token)) {
            return 'code-token-keyword';
        }
        if (/^[{}[\]();,.:]$/.test(token)) {
            return 'code-token-punctuation';
        }
        return '';
    }

    document.querySelectorAll('.article-body pre[data-lang="java"] > code').forEach(codeBlock => {
        highlightArticleCode(codeBlock, javaTokenPattern, javaTokenClass);
    });

    const sqlKeywords = new Set([
        'SELECT', 'FROM', 'WHERE', 'ORDER', 'BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET',
        'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'JOIN', 'LEFT',
        'RIGHT', 'INNER', 'OUTER', 'ON', 'AS', 'AND', 'OR', 'NOT', 'IN', 'IS',
        'LIKE', 'BETWEEN', 'GROUP', 'HAVING', 'DISTINCT', 'UNION', 'ALL',
        'CREATE', 'TABLE', 'PRIMARY', 'KEY', 'UNIQUE', 'INDEX', 'DEFAULT',
        'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'EXISTS'
    ]);
    const sqlTokenPattern = /--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'|"(?:[^"]|"")*"|:[A-Za-z_][\w]*|\b\d+(?:\.\d+)?\b|[A-Za-z_][\w]*|<>|!=|<=|>=|[=<>+*/%-]|[(),.;?]/g;

    function sqlTokenClass(token) {
        if (token.startsWith('--') || token.startsWith('/*')) {
            return 'code-token-comment';
        }
        if (token.startsWith("'") || token.startsWith('"')) {
            return 'code-token-string';
        }
        if (token.startsWith(':') || token === '?') {
            return 'code-token-variable';
        }
        if (/^\d/.test(token)) {
            return 'code-token-number';
        }
        if (/^(?:NULL|TRUE|FALSE)$/i.test(token)) {
            return 'code-token-literal';
        }
        if (sqlKeywords.has(token.toUpperCase())) {
            return 'code-token-keyword';
        }
        if (/^[=<>!+*/%-]/.test(token)) {
            return 'code-token-operator';
        }
        if (/^[(),.;]$/.test(token)) {
            return 'code-token-punctuation';
        }
        return '';
    }

    document.querySelectorAll('.article-body pre[data-lang="sql"] > code').forEach(codeBlock => {
        highlightArticleCode(codeBlock, sqlTokenPattern, sqlTokenClass);
    });

    const workflowTokenPattern = /AI\s+Badger|[↓→]|\b\d+\.(?=\s)|[A-Za-z_][A-Za-z0-9_-]*/g;

    document.querySelectorAll('.article-body pre[data-lang="workflow"] > code').forEach(codeBlock => {
        const source = codeBlock.textContent;
        const highlightedCode = document.createDocumentFragment();
        let sourceIndex = 0;

        for (const match of source.matchAll(workflowTokenPattern)) {
            const token = match[0];
            const tokenIndex = match.index;
            const normalizedToken = token.toLowerCase();
            let tokenClass = '';

            if (token === '↓' || token === '→') {
                tokenClass = 'code-token-workflow-arrow';
            } else if (/^\d+\.$/.test(token)) {
                tokenClass = 'code-token-workflow-step';
            } else if (articleCodeHighlightTokens.has(normalizedToken)) {
                tokenClass = 'code-token-brand';
            }

            if (!tokenClass) {
                continue;
            }
            if (tokenIndex > sourceIndex) {
                highlightedCode.append(source.slice(sourceIndex, tokenIndex));
            }

            const tokenElement = document.createElement('span');
            tokenElement.className = tokenClass;
            tokenElement.textContent = token;
            if (tokenClass === 'code-token-brand') {
                tokenElement.dataset.highlight = normalizedToken;
            }
            highlightedCode.append(tokenElement);
            sourceIndex = tokenIndex + token.length;
        }

        highlightedCode.append(source.slice(sourceIndex));
        codeBlock.replaceChildren(highlightedCode);
    });
})();
