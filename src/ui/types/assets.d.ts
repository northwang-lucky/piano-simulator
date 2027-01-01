// 声明 CSS 副作用导入，避免依赖 tsconfig 的 types 白名单修改。
declare module "*.css" {
  const classes: Record<string, string>;
  export default classes;
}
