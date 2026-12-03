import base from './vite.config';
export default (env) => { const c = base(env); return { ...c, esbuild: { ...(c.esbuild || {}), jsxDev: false }, define: { ...(c.define || {}), 'process.env.NODE_ENV': JSON.stringify('production') } }; };
