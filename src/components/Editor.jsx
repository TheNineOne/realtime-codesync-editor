import React from 'react';
import Editor from '@monaco-editor/react';

const CodeEditor = ({ code, onCodeChange, language, theme }) => {
    return (
        <div style={{ width: '100%', height: '100%' }}>
            <Editor
                height="100%"
                width="100%"
                language={language || "javascript"}
                theme={theme}
                value={code}
                onChange={(value) => onCodeChange(value)}
                options={{
                    minimap: { enabled: true },
                    fontSize: 16,
                    wordWrap: 'on',
                    automaticLayout: true,
                    scrollBeyondLastLine: false,
                    lineNumbers: 'on',
                    folding: true,
                    bracketPairColorization: { enabled: true },
                    autoClosingBrackets: 'always',
                    formatOnPaste: true,
                    formatOnType: true,
                    tabSize: 2,
                }}
            />
        </div>
    );
};

export default CodeEditor;
