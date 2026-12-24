// esbuild's "text" loader, configured in build.mjs.
declare module "*.txt" {
  const text: string;
  export default text;
}
