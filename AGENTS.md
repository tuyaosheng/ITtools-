# ITtools 项目指南

ITtools 是面向中小学信息技术课堂的单校、局域网教学平台，包含管理员、教师和学生三端。后端使用 Java 8、Spring Boot 2.7.18 和 PostgreSQL，前端使用 Vue 3、TypeScript、Vite 和 Element Plus。正式部署通常由一个 Spring Boot JAR 同时提供 API 和前端页面。

## 从哪里开始

以下路径相对于包含 `pom.xml` 的 Git 仓库根目录。工作区外层的旧版导出、虚拟机镜像、源码备份和交付包可用于参考。日常开发在本仓库进行。

- `ittools-app/` 是应用启动和装配模块，包含 `application.yml`、Flyway 迁移及后端集成测试。
- `modules/` 下的 `platform-core` 管理平台基础能力，`lab-core` 管理机房，`classroom-core` 管理课程和课堂，`grading-core` 负责评分，`homework-core` 负责作业和报表，`quiz-core` 负责测验，`interact-core` 负责课堂互动，`resource-core` 负责资源。
- `web/src/` 包含前端源码。API 和实时连接封装在 `api/`，角色布局在 `layouts/`，业务页面在 `views/`，课程页面类型和课堂控制台标签的注册表在 `modules/`，共享状态和样式分别在 `stores/`、`styles/`。
- `web/public/` 包含掌控板、Scratch、指法练习等静态应用和第三方资源。修改第三方资源前先查看所在目录的来源和许可说明。
- `tools/mpagent/` 是学生机掌控板助手，构建和运行方式见其 `README.md`。`scripts/demo/` 提供 Windows 演示环境脚本。

## 开发、测试和打包

除特别标明外，以下命令从仓库根目录运行。

| 用途 | 命令或前置条件 |
| --- | --- |
| 启动开发数据库 | `docker compose up -d db`，也可使用本机 PostgreSQL 14 或 16 |
| 构建开发用后端 | `mvn -DskipTests -Dskip.frontend.build=true install` |
| 启动后端 | `java -jar ittools-app/target/ittools-app-0.1.0-SNAPSHOT.jar`，默认端口 `8300` |
| 启动前端 | 在 `web/` 执行 `npm ci` 安装依赖，然后执行 `npm run dev`，默认端口 `5003` |
| 后端单元测试 | `mvn -Dskip.frontend.build=true test` |
| 后端单元和集成测试 | `mvn verify`，其中集成测试通过 Testcontainers 使用 Docker 启动 PostgreSQL |
| 前端测试和构建 | 在 `web/` 分别执行 `npm test` 和 `npm run build`，构建包括 TypeScript 类型检查 |
| 构建完整发布 JAR | `mvn package -DskipTests`，Maven 会构建前端并将 `web/dist` 打入 JAR |

Vite 开发服务器将 `/api`、`/ws`、`/courseware` 和 `/site/` 代理至后端。数据库连接可通过 `DB_URL`、`DB_USER` 和 `DB_PASSWORD` 覆盖，上传目录可通过 `STORAGE_ROOT` 指定。使用 `-Dskip.frontend.build=true` 打包时，若交付物需要包含前端，先在 `web/` 运行 `npm run build`。

## 修改项目时

- 后端代码保持 Java 8 兼容。沿用现有模块边界、API 封装和组件。改动接口时，检查调用它的前端页面和相关角色的权限。
- 表结构变更通过 `ittools-app/src/main/resources/db/migration/` 下新增的 `V{n}__说明.sql` 实现。以实际目录确定下一个版本号，保留已发布的迁移脚本和 Flyway 历史记录。Hibernate 启动时会校验实体和数据库结构。
- 涉及登录、角色权限、功能开关或实时消息时，沿用现有会话、CSRF、后端权限检查和 WebSocket 同源机制。涉及富文本或上传页面时，保留现有内容过滤和隔离机制。
- 涉及课堂流程时，按改动范围用教师和学生角色验证；涉及系统设置、班级或机房时，同时检查相关管理员路径。手工用例见 `docs/测试手册.md` 和 `docs/全功能测试清单_八年级课件版.md`。
- 演示数据使用独立演示库。运行重置脚本前，核对数据库和存储目录指向演示环境。

环境配置和部署见 `README.md`，打包与交付见 `docs/打包与交付流程.md`，设计和实施记录见 `docs/superpowers/`。
