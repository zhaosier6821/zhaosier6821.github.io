# 2027 · 涧水的个人成长系统

GitHub Pages path: `/2027/`

## 功能
- 总览 Dashboard：今日任务、年度目标、运动与创作概览
- 年度规划：季度主题、年度目标、行动清单
- 自媒体工作室：选题、脚本、拍摄、发布状态管理
- 身体管理：力量训练、攀岩与训练日志
- 阅读研究室：季度书单、阅读状态、知识笔记
- 每日 SOP：习惯打卡与日常节奏
- 复盘中心：周/月/季度复盘
- 数据设置：JSON 导入导出、Supabase 同步配置

## 本地数据
默认使用浏览器 localStorage。数据只存在于当前浏览器；请定期导出 JSON 备份。

## 启用多设备同步（Supabase）
1. 创建 Supabase 项目。
2. 在 SQL Editor 执行本目录的 `schema.sql`。
3. 在 Authentication > Providers 中启用 Email。
4. 在网站「设置与数据」中填写 Project URL 和 anon/publishable key。
5. 点击「连接并同步」，输入邮箱并通过邮件链接登录。之后可在登录设备间同步。
6. 只使用 anon/publishable key；绝不可将 service_role key 写入前端或提交到 GitHub。

表启用 RLS，数据按 `auth.uid() = user_id` 隔离。网站公开访问不意味着其他访客可以读取你的云端个人数据。

## 部署
本项目位于个人主页仓库的 `/2027/` 子目录。GitHub Pages 使用仓库根目录作为发布源时，子目录文件可直接访问：
`https://zhaosier6821.github.io/2027/`

## 安全与边界
- 不要把密码、service_role key、医疗报告、身份证件或私人联系方式放进公开仓库。
- 网站内容与示例数据是公开前端资源；不要在源代码里预置真实私人资料。
- 跨设备同步需要用户自己的 Supabase 项目和邮箱认证配置。未配置前仅本地保存。
