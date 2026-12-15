// `?raw` imports (Vite) for apps whose tsconfig doesn't load vite/client
declare module '*.svg?raw' {
  const content: string;
  export default content;
}
