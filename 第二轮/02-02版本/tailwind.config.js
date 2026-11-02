/** Tailwind + DaisyUI 本地预编译配置
 *  daisyui/dist/full.min.css 只含组件、不含 Tailwind 工具类，
 *  因此这里用官方插件方式把工具类与组件一起编译成 public/app.css。
 */
module.exports = {
  content: ['./public/**/*.html'],
  theme: { extend: {} },
  plugins: [require('daisyui')],
  daisyui: { themes: ['light'], logs: false },
};
