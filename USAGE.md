# Sylvie 候选名单

没有定时任务。仅在用户明确要求找博主时执行搜索，审核后如有符合条件的新名单才提交同步。仅要求查看时不入表。同步会处理尚未确认的历史批次。原始 6 条已入表，无需重发。

已部署时直接使用现有配置。运行 python -B check.py 和 node test.cjs 做离线检查。无需重复部署。云环境变量为 APIFY、SYLVIE_URL、SYNC_SECRET。Google 脚本属性为 APIFY_READ、SYNC_SECRET，后者与云端一致。不要在新对话粘贴密钥。确保允许 api.apify.com、script.google.com、script.googleusercontent.com。

恢复或首次配置

1. 在私人独立 Google Apps Script 项目粘贴 Sylvie.gs，添加 Google Sheets API 高级服务。项目不要与他人共享。
2. 在项目设置的脚本属性中设置 APIFY_READ（仅允许读取 sylvie-koc-inbox 的新 Apify 令牌）和 SYNC_SECRET（密码管理器随机生成的独立密钥，至少 32 字符）。不要使用聊天中出现过的令牌。
3. 运行 setup 授权，仅检查工作表和表头，不同步数据。部署为 Web 应用，以自己身份执行，外部调用需要允许匿名访问。入口可被公开请求，只有通过签名和时间检查的请求才可触发读取，恶意请求仍可能占用 Apps Script 执行配额。若组织禁止此方式，请停止，勿放宽组织安全策略。
4. 在云端安全环境变量配置相同的 SYNC_SECRET 及 SYLVIE_URL（部署的 /exec 地址），允许 script.google.com 和 script.googleusercontent.com。不要在聊天中发送密钥。删除 Web 应用部署可关闭入口。
5. 离线测试后，等用户下次要求找博主时再做真实验证。不要用定时器、后台轮询或自动重试。

仅在用户要求找人时运行 python pipeline.py（按标签发现）或 python pipeline.py 账号名1 账号名2（指定账号），使用 APIFY 环境变量，每次 Actor 调用设置 0.50 美元上限。审核简介与帖子，剔除经销商和非咨询账号，核实联系渠道及地区。仅当用户要求入表时，按 template.example 的 12 列顺序制作审核后的 CSV，再运行 python pipeline.py --publish-reviewed 文件名。串行提交，保留 QUEUE 历史。入队成功不代表 Google 写入成功，查看 Apps Script 执行日志核对。插件授权和 Apps Script 授权彼此独立。

测试命令为 node test.cjs。Google 端按名称匹配 Sylvie 的候选名单，检查前 30 行唯一表头，依照原列位置追加，DM 仅在上一行使用 Instagram 链接时填写。若原表采用特殊的粉丝数单位或自定义下拉项，先核对格式。不要将密钥或原表导出存入 Git。
