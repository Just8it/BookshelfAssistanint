const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName === 'zustand' || moduleName.startsWith('zustand/')) {
        // For the main entry point
        if (moduleName === 'zustand') {
            return {
                filePath: path.resolve(__dirname, 'node_modules/zustand/index.js'),
                type: 'sourceFile',
            };
        }
        // For subpaths like 'zustand/middleware'
        // We need to map 'zustand/foo' -> 'node_modules/zustand/foo.js' (CommonJS)
        const subpath = moduleName.replace('zustand/', '');
        return {
            filePath: path.resolve(__dirname, `node_modules/zustand/${subpath}.js`),
            type: 'sourceFile',
        };
    }
    // Let Metro handle other requests
    return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
