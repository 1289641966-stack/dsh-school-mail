window.__ModuleLoader__.load({
  id: '@local/dsh-school-mail',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState } = React

    const API = '/api/school-mail'
    const NS = 'schoolMail'
    const EMAIL_PATTERN = /^[^\s@]+@(?:[a-z0-9-]+\.)*tongji\.edu\.cn$/i

    const STRINGS = {
      zh: {
        nav: '同济大学邮箱',
        panel: '同济邮箱',
        title: '同济大学邮箱',
        lead: '在 DSH 侧边栏中查看、搜索和阅读学校邮箱的邮件。',
        connectionTitle: '连接状态',
        refreshStatus: '刷新状态',
        mailRefresh: '刷新邮件',
        accountSettings: '账号设置',
        backToMail: '返回邮箱',
        foldersTitle: '邮件文件夹',
        folder_inbox: '收件箱',
        folder_drafts: '草稿箱',
        folder_sent: '已发送',
        folder_trash: '已删除',
        folder_junk: '垃圾邮件',
        folder_archive: '归档',
        folder_flagged: '星标邮件',
        folder_all: '全部邮件',
        folder_important: '重要邮件',
        loadingFolders: '正在加载文件夹…',
        loadingMessages: '正在加载邮件…',
        loadingMessage: '正在读取邮件…',
        messagesTitle: '邮件列表',
        readerTitle: '邮件内容',
        noSubject: '（无主题）',
        loadingMore: '正在加载更多…',
        loadMore: '加载更多邮件',
        noMessages: '这个文件夹里还没有邮件。',
        noSearchResults: '没有找到匹配的邮件。',
        noFolders: '没有可用的邮件文件夹。',
        summaryTitle: '发件人汇总',
        summarySubtitle: '收件箱 + 垃圾邮件',
        summaryAll: '全部发件人',
        summaryNoMessages: '收件箱和垃圾邮件中没有可显示的邮件。',
        summaryTruncated: '每个文件夹最多汇总最新 500 封邮件；未读数量按整个文件夹统计。',
        unreadSidebarLabel: '有 {count} 封未读邮件',
        unreadSidebarTitle: '未读邮件',
        rightbarGuideDescription: '在右侧查看收件箱、切换文件夹和阅读邮件',
        backToMessages: '返回邮件列表',
        openLinkInBrowser: '在默认浏览器中打开',
        chooseMessage: '从列表里选择一封邮件查看内容。',
        searchPlaceholder: '搜索当前文件夹…',
        searchSubmit: '搜索',
        unreadOnly: '只看未读',
        searchLimitHint: '只显示最新 30 封匹配邮件，请缩小搜索条件。',
        fromLabel: '发件人',
        toLabel: '收件人',
        ccLabel: '抄送',
        dateLabel: '时间',
        statusLabel: '状态',
        statusUnread: '未读',
        statusRead: '已读',
        autoReadHint: '打开未读邮件会自动标为已读，并同步到邮箱服务器。',
        attachmentsLabel: '附件',
        attachmentsHint: '附件在这里只显示名称、类型和大小，当前不支持在侧栏下载。',
        bodyTruncated: '正文过长，已截断显示。',
        emptyBody: '（没有可读的文本正文）',
        loading: '正在读取连接状态…',
        loadFailed: '读取连接状态失败。请确认 DSH 正在运行，然后重试。',
        retry: '重试',
        connected: '已保存凭据',
        notConnected: '尚未连接',
        noAccountHelp: '尚未保存邮箱凭据。填写下方表单即可连接。',
        emailLabel: '同济邮箱地址',
        serverLabel: 'IMAP 服务器',
        savedAtLabel: '上次保存',
        test: '测试已保存的连接',
        testing: '正在测试…',
        disconnecting: '正在清除…',
        disconnect: '清除凭据',
        confirmDisconnect: '确定清除已保存的邮箱凭据吗？之后这个插件将无法访问邮箱。',
        confirm: '确认清除',
        cancel: '取消',
        formTitle: '邮箱账号',
        formHint: '修改后会先测试登录，成功后才保存。',
        emailPlaceholder: 'name@tongji.edu.cn',
        emailHelp: '请填写完整的学校邮箱地址（@tongji.edu.cn）。',
        passwordLabel: '客户端专用密码',
        passwordPlaceholderNew: '在网页邮箱生成的专用密码',
        passwordPlaceholderKeep: '留空则保留已保存的专用密码',
        passwordHelp: '这不是网页登录密码。请先在网页邮箱中生成客户端专用密码（见下方步骤）；如果找不到这个选项，请确认网页邮箱已开启 IMAP 服务。',
        dirtyHint: '表单有未保存的修改。请先点击「保存并测试连接」，再测试已保存的连接。',
        save: '保存并测试连接',
        saving: '正在验证并保存…',
        savedOk: '连接成功，邮箱凭据已保存。请从侧边栏打开「同济邮箱」查看邮件。',
        testedOk: '连接正常：IMAP 登录成功。',
        disconnectedOk: '已清除保存的邮箱凭据。',
        guideTitle: '如何获取客户端专用密码',
        guide1: '打开 ',
        guide1After: ' 并登录你的学校邮箱。',
        guide2: '在网页邮箱中进入「设置 → 安全设置 → 客户端专用密码」（如果界面不同，请查找「客户端专用密码」），生成一个新的专用密码。',
        guide3: '把邮箱地址和专用密码填入上面的「邮箱账号」表单，点击「保存并测试连接」。',
        guide4: '保存成功后，从侧边栏打开「同济邮箱」即可查看邮件。',
        openWebmail: 'mail.tongji.edu.cn',
        privacyNote: '专用密码保存在本机 DSH 凭据库中，不会显示在对话或会话记录里。本插件只通过 TLS 连接 imap.tongji.edu.cn:993。邮箱仅供侧边栏查看：插件不向模型注册任何邮箱工具，邮箱数据只通过需登录的 DSH 侧栏接口读取。插件不包含发送邮件功能。',
        needEmail: '请输入有效的同济大学邮箱地址（例如 name@tongji.edu.cn）。',
        needPassword: '请输入网页邮箱生成的客户端专用密码。',
        errorUnknown: '操作失败，请稍后重试。',
        err_INVALID_EMAIL: '请输入有效的同济大学邮箱地址（例如 name@tongji.edu.cn）。',
        err_INVALID_PASSWORD: '请输入网页邮箱生成的客户端专用密码。',
        err_MAIL_NOT_CONFIGURED: '同济大学邮箱尚未连接，请先填写邮箱账号。',
        err_IMAP_AUTH_FAILED: '登录失败：请确认邮箱地址正确，并填写网页邮箱「设置 → 安全设置 → 客户端专用密码」中生成的专用密码，而不是网页登录密码。若仍失败，请确认学校已为账号开启 IMAP 服务。',
        err_IMAP_CONNECTION_FAILED: '无法连接学校邮箱服务器。请检查网络，校外可尝试连接学校 VPN。',
        err_IMAP_TIMEOUT: '连接学校邮箱服务器超时，请稍后重试。',
        err_IMAP_CONNECTION_CLOSED: '与学校邮箱服务器的连接中断，请重试。',
        err_IMAP_TLS_ERROR: '学校邮箱服务器的 TLS 证书校验失败，已停止连接。',
        err_IMAP_COMMAND_FAILED: '学校邮箱服务器拒绝了这次操作，请稍后重试。',
        err_IMAP_LITERAL_UNSUPPORTED: '学校邮箱服务器不支持发送非 ASCII 内容所需的 IMAP 扩展。',
        err_MAIL_FOLDER_NOT_FOUND: '找不到指定的邮件文件夹。',
        err_MAIL_MESSAGE_NOT_FOUND: '找不到这封邮件，它可能已被移动或删除。',
        err_MAIL_MESSAGE_TOO_LARGE: '邮件过大，无法在 DSH 中读取。请改用网页邮箱查看。',
        err_MAIL_DRAFTS_FOLDER_MISSING: '找不到草稿箱文件夹。',
        err_MAIL_ATTACHMENT_WRITE_FAILED: '保存附件失败。',
        err_MAIL_ATTACHMENT_NOT_FOUND: '找不到这个附件。',
        err_MAIL_INVALID_ARGS: '请求的参数不正确。',
        err_METHOD_NOT_ALLOWED: '不支持的请求方法。',
        err_REQUEST_TOO_LARGE: '请求内容过大。',
        err_INVALID_JSON: '请求格式无效。',
        err_NOT_FOUND: '找不到请求的接口。',
        err_IMAP_ABORTED: '操作已取消。',
        err_MAIL_ERROR: '学校邮箱操作失败，请稍后重试。',
        err_NETWORK_ERROR: '无法与 DSH 通信，请确认 DSH 正在运行。',
        err_INTERNAL_ERROR: 'DSH 处理请求时出错，请稍后重试。',
      },
      en: {
        nav: 'Tongji University mail',
        panel: 'Tongji mail',
        title: 'Tongji University mail',
        lead: 'Read, search, and browse your school mailbox in the DSH sidebar.',
        connectionTitle: 'Connection status',
        refreshStatus: 'Refresh status',
        mailRefresh: 'Refresh mail',
        accountSettings: 'Account settings',
        backToMail: 'Back to mail',
        foldersTitle: 'Mail folders',
        folder_inbox: 'Inbox',
        folder_drafts: 'Drafts',
        folder_sent: 'Sent',
        folder_trash: 'Trash',
        folder_junk: 'Junk',
        folder_archive: 'Archive',
        folder_flagged: 'Flagged',
        folder_all: 'All mail',
        folder_important: 'Important',
        loadingFolders: 'Loading folders…',
        loadingMessages: 'Loading messages…',
        loadingMessage: 'Reading message…',
        messagesTitle: 'Messages',
        readerTitle: 'Message',
        noSubject: '(No subject)',
        loadingMore: 'Loading more…',
        loadMore: 'Load more messages',
        noMessages: 'There are no messages in this folder yet.',
        noSearchResults: 'No matching messages were found.',
        noFolders: 'No mail folders are available.',
        summaryTitle: 'Senders',
        summarySubtitle: 'Inbox + Junk',
        summaryAll: 'All senders',
        summaryNoMessages: 'There are no messages to show from the inbox and junk folder.',
        summaryTruncated: 'Each folder is summarized from its newest 500 messages; unread counts cover the whole folder.',
        unreadSidebarLabel: '{count} unread messages',
        unreadSidebarTitle: 'Unread mail',
        rightbarGuideDescription: 'Read your inbox, switch folders, and read mail in the right sidebar',
        backToMessages: 'Back to messages',
        openLinkInBrowser: 'Open in the default browser',
        chooseMessage: 'Choose a message from the list to read it.',
        searchPlaceholder: 'Search this folder…',
        searchSubmit: 'Search',
        unreadOnly: 'Unread only',
        searchLimitHint: 'Showing the newest 30 matches. Narrow the search to see fewer.',
        fromLabel: 'From',
        toLabel: 'To',
        ccLabel: 'Cc',
        dateLabel: 'Date',
        statusLabel: 'Status',
        statusUnread: 'Unread',
        statusRead: 'Read',
        autoReadHint: 'Opening an unread message marks it as read on the mail server.',
        attachmentsLabel: 'Attachments',
        attachmentsHint: 'Attachments are listed here by name, type, and size; sidebar downloads are not available.',
        bodyTruncated: 'The message is too long and has been truncated for display.',
        emptyBody: '(No readable text body.)',
        loading: 'Loading connection status…',
        loadFailed: 'Could not load the connection status. Check that DSH is running and try again.',
        retry: 'Retry',
        connected: 'Credentials saved',
        notConnected: 'Not connected',
        noAccountHelp: 'No mailbox credentials are saved yet. Fill in the form below to connect.',
        emailLabel: 'Tongji email address',
        serverLabel: 'IMAP server',
        savedAtLabel: 'Last saved',
        test: 'Test saved connection',
        testing: 'Testing…',
        disconnecting: 'Removing…',
        disconnect: 'Remove credentials',
        confirmDisconnect: 'Remove the saved mailbox credentials? The plugin will no longer be able to access the mailbox.',
        confirm: 'Remove',
        cancel: 'Cancel',
        formTitle: 'Mailbox account',
        formHint: 'A new entry is tested first and saved only after login succeeds.',
        emailPlaceholder: 'name@tongji.edu.cn',
        emailHelp: 'Use your full school email address (@tongji.edu.cn).',
        passwordLabel: 'Client-specific password',
        passwordPlaceholderNew: 'The dedicated password generated in webmail',
        passwordPlaceholderKeep: 'Leave blank to keep the saved password',
        passwordHelp: 'This is not your webmail login password. Generate a client-specific password in webmail first (see the steps below); if you cannot find that option, check that IMAP is enabled for the mailbox in webmail.',
        dirtyHint: 'The form has unsaved changes. Choose Save and test connection first, then test the saved connection.',
        save: 'Save and test connection',
        saving: 'Verifying and saving…',
        savedOk: 'Connected. The mailbox credentials are saved. Open Tongji mail from the sidebar to read your messages.',
        testedOk: 'Connection is healthy: IMAP login succeeded.',
        disconnectedOk: 'The saved mailbox credentials were removed.',
        guideTitle: 'How to get a client-specific password',
        guide1: 'Open ',
        guide1After: ' and sign in to your school mailbox.',
        guide2: 'In webmail, go to Settings → Security settings → Client-specific password (look for “Client-specific password” if your UI differs) and generate a new dedicated password.',
        guide3: 'Enter the email address and the dedicated password in the Mailbox account form above, then choose Save and test connection.',
        guide4: 'After it is saved, open Tongji mail from the sidebar to view your messages.',
        openWebmail: 'mail.tongji.edu.cn',
        privacyNote: 'The dedicated password is kept in the local DSH credential store and is not shown in chats or session logs. The plugin connects only to imap.tongji.edu.cn:993 over TLS. Mail is for the sidebar only: this plugin registers no model-facing mail tools, and mail data is read only through the authenticated DSH sidebar route. Sending email is not included.',
        needEmail: 'Enter a valid Tongji email address (for example name@tongji.edu.cn).',
        needPassword: 'Enter the client-specific password generated in webmail.',
        errorUnknown: 'The operation failed. Please try again.',
        err_INVALID_EMAIL: 'Enter a valid Tongji email address (for example name@tongji.edu.cn).',
        err_INVALID_PASSWORD: 'Enter the client-specific password generated in webmail.',
        err_MAIL_NOT_CONFIGURED: 'The Tongji mailbox is not connected yet. Fill in the mailbox account first.',
        err_IMAP_AUTH_FAILED: 'Login failed. Check the email address and use the dedicated password generated in webmail under Settings → Security settings → Client-specific password, not the webmail login password. If it still fails, check that the school has enabled IMAP for the account.',
        err_IMAP_CONNECTION_FAILED: 'Could not reach the school mail server. Check your network; off campus, connect to the school VPN and try again.',
        err_IMAP_TIMEOUT: 'The school mail server did not respond in time. Please try again later.',
        err_IMAP_CONNECTION_CLOSED: 'The connection to the school mail server was closed. Please try again.',
        err_IMAP_TLS_ERROR: 'The school mail server failed TLS certificate verification. The connection was stopped.',
        err_IMAP_COMMAND_FAILED: 'The school mail server refused the operation. Please try again later.',
        err_IMAP_LITERAL_UNSUPPORTED: 'The school mail server lacks the IMAP extension needed for non-ASCII content.',
        err_MAIL_FOLDER_NOT_FOUND: 'The requested mail folder was not found.',
        err_MAIL_MESSAGE_NOT_FOUND: 'That message was not found; it may have been moved or deleted.',
        err_MAIL_MESSAGE_TOO_LARGE: 'The message is too large to read in DSH. Use webmail instead.',
        err_MAIL_DRAFTS_FOLDER_MISSING: 'The drafts folder could not be found.',
        err_MAIL_ATTACHMENT_WRITE_FAILED: 'The attachment could not be saved.',
        err_MAIL_ATTACHMENT_NOT_FOUND: 'That attachment could not be found.',
        err_MAIL_INVALID_ARGS: 'The request contains invalid arguments.',
        err_METHOD_NOT_ALLOWED: 'This request method is not supported.',
        err_REQUEST_TOO_LARGE: 'The request is too large.',
        err_INVALID_JSON: 'The request format is invalid.',
        err_NOT_FOUND: 'The requested endpoint was not found.',
        err_IMAP_ABORTED: 'The operation was cancelled.',
        err_MAIL_ERROR: 'The school mail operation failed. Please try again.',
        err_NETWORK_ERROR: 'Could not communicate with DSH. Check that DSH is running.',
        err_INTERNAL_ERROR: 'DSH hit an internal error while handling the request. Please try again.',
      },
    }

    const CSS = `
.tjmail-page { width:100%; box-sizing:border-box; color:var(--dsw-alias-label-primary); }
.tjmail-page.is-standalone { height:100%; min-height:0; overflow:auto; background:var(--dsw-alias-bg-base); }
.tjmail-page.is-standalone .tjmail-inner { margin:0 auto; padding:24px clamp(16px,4vw,32px) 48px; box-sizing:border-box; }
.tjmail-page.is-standalone .tjmail-title { font-size:20px; line-height:28px; }
.tjmail-inner { display:flex; flex-direction:column; gap:20px; width:100%; max-width:720px; min-width:0; }
.tjmail-head { display:flex; flex-direction:column; gap:6px; }
.tjmail-title { margin:0; font-size:16px; line-height:24px; font-weight:600; }
.tjmail-lead { margin:0; color:var(--dsw-alias-label-secondary); font-size:14px; line-height:22px; }
.tjmail-card { display:flex; flex-direction:column; gap:14px; min-width:0; box-sizing:border-box; padding:16px; border:0.5px solid var(--dsw-alias-border-l1); border-radius:14px; background:var(--dsw-alias-bg-layer-1); }
.tjmail-card-title { margin:0; font-size:14px; line-height:22px; font-weight:600; }
.tjmail-status-head { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; }
.tjmail-state { display:inline-flex; align-items:center; gap:6px; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:20px; font-weight:600; }
.tjmail-state.is-on { color:var(--dsw-alias-label-primary); }
.tjmail-dot { width:7px; height:7px; border-radius:50%; background:var(--dsw-alias-state-idle-primary); }
.tjmail-state.is-on .tjmail-dot { background:var(--dsw-alias-state-success-primary); }
.tjmail-meta { display:flex; flex-direction:column; gap:4px; margin:0; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:21px; }
.tjmail-meta div { display:flex; flex-wrap:wrap; gap:5px 8px; }
.tjmail-meta strong { color:var(--dsw-alias-label-primary); font-weight:500; overflow-wrap:anywhere; }
.tjmail-actions { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.tjmail-button { display:inline-flex; align-items:center; justify-content:center; min-height:32px; box-sizing:border-box; padding:0 12px; border:1px solid var(--dsw-alias-border-l2); border-radius:9px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); font:inherit; font-size:13px; line-height:20px; white-space:nowrap; cursor:pointer; }
.tjmail-button:hover:not(:disabled) { border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-brand-primary); }
.tjmail-button:focus-visible, .tjmail-input:focus-visible, .tjmail-link:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.tjmail-button:disabled { opacity:.55; cursor:default; }
.tjmail-button-primary { border-color:var(--dsw-alias-brand-primary); background:var(--dsw-alias-brand-primary); color:var(--dsw-alias-bg-base); font-weight:600; }
.tjmail-button-primary:hover:not(:disabled) { color:var(--dsw-alias-bg-base); filter:brightness(1.05); }
.tjmail-button-danger { color:var(--dsw-alias-state-error-primary); border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 40%,var(--dsw-alias-border-l1)); }
.tjmail-button-danger:hover:not(:disabled) { color:var(--dsw-alias-state-error-primary); border-color:var(--dsw-alias-state-error-primary); }
.tjmail-form { gap:14px; }
.tjmail-field { display:flex; flex-direction:column; gap:6px; min-width:0; }
.tjmail-label { color:var(--dsw-alias-label-primary); font-size:13px; line-height:20px; font-weight:600; }
.tjmail-input { width:100%; height:36px; box-sizing:border-box; padding:0 11px; border:1px solid var(--dsw-alias-border-l2); border-radius:9px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); font:inherit; font-size:13px; outline:none; }
.tjmail-input::placeholder { color:var(--dsw-alias-label-secondary); opacity:.72; }
.tjmail-input:focus { border-color:var(--dsw-alias-brand-primary); }
.tjmail-input:disabled { opacity:.65; }
.tjmail-help { margin:0; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:19px; overflow-wrap:anywhere; }
.tjmail-notice { box-sizing:border-box; width:100%; padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-size:13px; line-height:20px; overflow-wrap:anywhere; }
.tjmail-notice-ok { border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,var(--dsw-alias-border-l1)); background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 6%,var(--dsw-alias-bg-layer-1)); }
.tjmail-notice-error { border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,var(--dsw-alias-border-l1)); background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 6%,var(--dsw-alias-bg-layer-1)); }
.tjmail-guide { gap:10px; }
.tjmail-steps { display:flex; flex-direction:column; gap:6px; margin:0; padding-left:20px; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:21px; }
.tjmail-steps li { padding-left:2px; }
.tjmail-link { color:var(--dsw-alias-brand-primary); text-decoration:none; overflow-wrap:anywhere; }
.tjmail-link:hover { text-decoration:underline; }
.tjmail-footer-note { margin:0; padding-top:12px; border-top:1px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-secondary); font-size:12px; line-height:19px; overflow-wrap:anywhere; }
.tjmail-confirm { display:flex; flex-direction:column; gap:8px; padding:10px 12px; border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 35%,var(--dsw-alias-border-l1)); border-radius:10px; background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 5%,var(--dsw-alias-bg-base)); }
.tjmail-loading { margin:0; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:21px; }
.tjmail-load-error { display:flex; flex-direction:column; align-items:flex-start; gap:10px; }
.tjmail-load-error p { margin:0; color:var(--dsw-alias-label-primary); font-size:13px; line-height:21px; }
.tjmail-head-row { display:flex; align-items:flex-start; justify-content:space-between; flex-wrap:wrap; gap:12px; }
.tjmail-head-copy { display:flex; flex-direction:column; gap:6px; min-width:0; }
.tjmail-mail-shell { display:flex; flex-direction:column; gap:18px; width:100%; max-width:1360px; margin:0 auto; padding:24px clamp(16px,3vw,32px) 42px; box-sizing:border-box; }
.tjmail-mail-head { display:flex; align-items:flex-start; justify-content:space-between; flex-wrap:wrap; gap:12px; }
.tjmail-mail-heading { display:flex; flex-direction:column; gap:5px; min-width:0; }
.tjmail-mail-account { display:flex; align-items:center; flex-wrap:wrap; gap:6px 8px; margin:0; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:20px; }
.tjmail-mail-account strong { color:var(--dsw-alias-label-primary); font-weight:500; overflow-wrap:anywhere; }
.tjmail-mail-layout { display:grid; grid-template-columns:160px 220px minmax(260px,340px) minmax(0,1fr); grid-template-areas:"folders summary messages reader"; align-items:start; gap:12px; }
.tjmail-folders-pane { grid-area:folders; }
.tjmail-summary-pane { grid-area:summary; }
.tjmail-messages-pane { grid-area:messages; }
.tjmail-reader-pane { grid-area:reader; }
.tjmail-pane { padding:14px; gap:12px; }
.tjmail-pane-title { margin:0; font-size:13px; line-height:20px; font-weight:600; }
.tjmail-folder-list { display:flex; flex-direction:column; gap:3px; }
.tjmail-folder { display:block; width:100%; box-sizing:border-box; padding:7px 9px; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-secondary); text-align:left; font:inherit; font-size:13px; line-height:20px; cursor:pointer; overflow-wrap:anywhere; }
.tjmail-folder:hover { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); }
.tjmail-folder.is-active { background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent); color:var(--dsw-alias-brand-primary); font-weight:600; }
.tjmail-folder:disabled { opacity:.55; cursor:default; }
.tjmail-folder:focus-visible, .tjmail-message:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.tjmail-sender-list { display:flex; flex-direction:column; gap:3px; }
.tjmail-sender { display:flex; flex-direction:column; gap:3px; width:100%; min-width:0; box-sizing:border-box; padding:8px; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; text-align:left; cursor:pointer; }
.tjmail-sender:hover { background:var(--dsw-alias-bg-layer-2); }
.tjmail-sender.is-active { background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent); }
.tjmail-sender.is-active .tjmail-sender-name { color:var(--dsw-alias-brand-primary); }
.tjmail-sender:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.tjmail-sender.is-all { border-bottom:1px solid var(--dsw-alias-border-l1); border-radius:8px 8px 0 0; padding-bottom:10px; }
.tjmail-sender-head { display:flex; align-items:center; justify-content:space-between; gap:6px; min-width:0; }
.tjmail-sender-name { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:13px; line-height:19px; font-weight:600; }
.tjmail-sender-meta { display:block; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-secondary); font-size:11px; line-height:17px; }
.tjmail-side-badge { display:inline-flex; align-items:center; justify-content:center; min-width:18px; height:18px; box-sizing:border-box; padding:0 5px; border-radius:999px; background:var(--dsw-alias-brand-primary); color:var(--dsw-alias-bg-base); font-size:10px; line-height:16px; font-weight:700; font-variant-numeric:tabular-nums; white-space:nowrap; pointer-events:none; }
.tjmail-search { display:flex; align-items:center; gap:6px; }
.tjmail-search .tjmail-input { flex:1 1 auto; min-width:0; }
.tjmail-filter { display:flex; align-items:center; gap:6px; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:19px; cursor:pointer; }
.tjmail-filter input { accent-color:var(--dsw-alias-brand-primary); }
.tjmail-list-meta { margin:0; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:19px; overflow-wrap:anywhere; }
.tjmail-message-list { display:flex; flex-direction:column; gap:2px; margin:0; padding:0; list-style:none; }
.tjmail-message-li { margin:0; padding:0; }
.tjmail-message { display:flex; flex-direction:column; gap:3px; width:100%; box-sizing:border-box; min-width:0; padding:9px 8px; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; text-align:left; cursor:pointer; }
.tjmail-message:hover { background:var(--dsw-alias-bg-layer-2); }
.tjmail-message.is-active { background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent); }
.tjmail-message.is-active .tjmail-message-subject { color:var(--dsw-alias-brand-primary); }
.tjmail-message-top { display:flex; align-items:baseline; justify-content:space-between; gap:8px; min-width:0; }
.tjmail-message-from { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.tjmail-message-date { flex:none; color:var(--dsw-alias-label-secondary); font-size:11px; line-height:17px; font-variant-numeric:tabular-nums; }
.tjmail-message-subject { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; font-size:13px; line-height:19px; overflow-wrap:anywhere; }
.tjmail-message.is-unread .tjmail-message-subject, .tjmail-message.is-unread .tjmail-message-from { color:var(--dsw-alias-label-primary); font-weight:600; }
.tjmail-unread-badge { flex:none; display:inline-flex; align-items:center; height:18px; padding:0 5px; border-radius:5px; color:var(--dsw-alias-brand-primary); background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent); font-size:10px; line-height:16px; font-weight:600; white-space:nowrap; }
.tjmail-empty { margin:0; padding:18px 6px; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:21px; }
.tjmail-load-more { align-self:center; margin-top:4px; }
.tjmail-reader { min-height:260px; }
.tjmail-reader-subject { margin:0; color:var(--dsw-alias-label-primary); font-size:17px; line-height:25px; font-weight:600; overflow-wrap:anywhere; }
.tjmail-reader-meta { display:flex; flex-direction:column; gap:3px; margin:0; padding-bottom:11px; border-bottom:1px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-secondary); font-size:12px; line-height:19px; }
.tjmail-reader-meta div { display:flex; flex-wrap:wrap; gap:2px 6px; }
.tjmail-reader-meta strong { color:var(--dsw-alias-label-primary); font-weight:500; overflow-wrap:anywhere; }
.tjmail-body { color:var(--dsw-alias-label-primary); font-size:14px; line-height:1.75; white-space:pre-wrap; overflow-wrap:anywhere; word-break:break-word; }
.tjmail-body-link { color:var(--dsw-alias-brand-primary); text-decoration:underline; text-underline-offset:2px; overflow-wrap:anywhere; cursor:pointer; }
.tjmail-body-link:hover { text-decoration-thickness:2px; }
.tjmail-body-link:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; border-radius:2px; }
.tjmail-reader-note { margin:0; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:19px; }
.tjmail-attachments { display:flex; flex-direction:column; gap:6px; padding-top:10px; border-top:1px solid var(--dsw-alias-border-l1); }
.tjmail-attachments-title { margin:0; font-size:13px; line-height:20px; font-weight:600; }
.tjmail-attachment-list { display:flex; flex-direction:column; gap:4px; margin:0; padding:0; list-style:none; }
.tjmail-attachment { margin:0; color:var(--dsw-alias-label-primary); font-size:12px; line-height:19px; overflow-wrap:anywhere; }
.tjmail-attachment span { color:var(--dsw-alias-label-secondary); }
.tjmail-reader-back-row { display:none; }
.tjmail-rightbar { width:100%; height:100%; min-height:0; }
.tjmail-rightbar .tjmail-mail-shell { max-width:none; padding:14px 12px 30px; gap:14px; }
.tjmail-rightbar .tjmail-mail-layout { grid-template-columns:minmax(0,1fr); grid-template-areas:"folders" "messages"; gap:10px; }
.tjmail-rightbar .tjmail-summary-pane { display:none; }
.tjmail-rightbar .tjmail-folder-list { flex-direction:row; flex-wrap:wrap; }
.tjmail-rightbar .tjmail-folder { width:auto; }
.tjmail-rightbar .tjmail-pane { padding:12px; gap:10px; }
.tjmail-rightbar .tjmail-actions .tjmail-button { flex:1 1 auto; }
.tjmail-rightbar .tjmail-search { flex-wrap:wrap; }
.tjmail-rightbar .tjmail-search .tjmail-input { flex-basis:160px; }
.tjmail-rightbar .tjmail-page.is-standalone .tjmail-inner { padding:16px 12px 30px; }
.tjmail-rightbar .tjmail-mail-head .tjmail-title { font-size:18px; line-height:26px; }
.tjmail-rightbar .tjmail-mail-layout.has-reader { grid-template-areas:"reader"; }
.tjmail-rightbar .tjmail-mail-layout.has-reader .tjmail-folders-pane,
.tjmail-rightbar .tjmail-mail-layout.has-reader .tjmail-messages-pane { display:none; }
.tjmail-rightbar .tjmail-mail-layout:not(.has-reader) .tjmail-reader-pane { display:none; }
.tjmail-rightbar .tjmail-reader-back-row { display:flex; }
@media (max-width:1450px) {
  .tjmail-mail-layout { grid-template-columns:160px 220px minmax(0,1fr); grid-template-areas:"folders summary messages" "reader reader reader"; }
}
@media (max-width:1080px) {
  .tjmail-mail-layout { grid-template-columns:160px minmax(0,1fr); grid-template-areas:"folders summary" "messages messages" "reader reader"; }
}
@media (max-width:720px) {
  .tjmail-mail-shell { padding:16px 12px 32px; }
  .tjmail-mail-layout { grid-template-columns:1fr; grid-template-areas:"folders" "summary" "messages" "reader"; }
  .tjmail-folder-list { flex-direction:row; flex-wrap:wrap; }
  .tjmail-folder { width:auto; }
}
@media (max-width:480px) {
  .tjmail-inner { gap:16px; }
  .tjmail-card { padding:14px; border-radius:12px; }
  .tjmail-actions .tjmail-button { flex:1 1 auto; }
}
`

    async function requestApi(path, init) {
      let response
      try {
        response = await fetch(API + path, {
          credentials: 'same-origin',
          cache: 'no-store',
          ...(init || {}),
          headers: {
            accept: 'application/json',
            ...(init && init.body ? { 'content-type': 'application/json' } : {}),
            ...(init && init.headers ? init.headers : {}),
          },
        })
      } catch (cause) {
        const error = new Error('Network request failed')
        error.code = 'NETWORK_ERROR'
        error.cause = cause
        throw error
      }
      let payload
      try {
        payload = await response.json()
      } catch {
        payload = undefined
      }
      if (!response.ok || !payload || payload.ok !== true) {
        const info = payload && payload.error ? payload.error : {}
        const error = new Error(info.message || ('HTTP ' + response.status))
        error.code = info.code || ('HTTP_' + response.status)
        error.status = response.status
        throw error
      }
      return payload
    }

    function pickText(t, key) {
      const value = t(key)
      if (typeof value === 'string' && value !== key) return value
      return ''
    }

    function noticeText(t, notice) {
      if (!notice) return ''
      if (notice.key) return t(notice.key)
      const mapped = notice.code ? pickText(t, 'err_' + notice.code) : ''
      if (mapped) return mapped
      return notice.message || t('errorUnknown')
    }

    function formatSavedAt(value, lang) {
      const date = value ? new Date(value) : null
      if (!date || Number.isNaN(date.getTime())) return ''
      try {
        return date.toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US', {
          year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
        })
      } catch {
        return date.toLocaleString()
      }
    }

    function focusSoon(ref) {
      window.requestAnimationFrame(() => {
        const element = ref && ref.current
        if (element && typeof element.focus === 'function') element.focus()
      })
    }

    function PanelIcon({ size }) {
      const edge = typeof size === 'number' ? size : 20
      return h('svg', {
        viewBox: '0 0 24 24', width: edge, height: edge, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false,
      },
        h('rect', { x: 3.2, y: 5, width: 17.6, height: 14, rx: 3.2 }),
        h('path', { d: 'M4.3 7.4 12 13.3l7.7-5.9' }),
        h('path', { d: 'M4.6 17.7 9.5 13M19.4 17.7l-4.9-4.7' }),
      )
    }

    function isMessageUnread(message) {
      return !(message.flags || []).some(flag => String(flag).toLowerCase() === '\\seen')
    }

    function flagsWithSeen(flags) {
      const list = Array.isArray(flags) ? flags : []
      return list.some(flag => String(flag).toLowerCase() === '\\seen') ? list : [...list, '\\Seen']
    }

    function applyAutoReadToMessages(messages, folderName, uid, flags, removeFromUnreadList) {
      return messages.reduce((next, item) => {
        const itemFolder = item.folder || folderName
        if (item.uid === uid && itemFolder === folderName) {
          if (!removeFromUnreadList) next.push({ ...item, flags })
        } else {
          next.push(item)
        }
        return next
      }, [])
    }

    function applyAutoReadToSummary(previous, folderName, uid, flags) {
      if (!previous) return previous
      const inInbox = previous.inbox && previous.inbox.name === folderName
      const inJunk = previous.junk && previous.junk.name === folderName
      if (!inInbox && !inJunk) return previous
      const decrement = value => Math.max(0, (value || 0) - 1)
      return {
        ...previous,
        inbox: inInbox ? { ...previous.inbox, unread: decrement(previous.inbox.unread) } : previous.inbox,
        junk: inJunk ? { ...previous.junk, unread: decrement(previous.junk.unread) } : previous.junk,
        unread: decrement(previous.unread),
        messages: (previous.messages || []).map(item =>
          item.folder === folderName && item.uid === uid ? { ...item, flags } : item),
      }
    }

    function formatFileSize(bytes) {
      if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return ''
      if (bytes < 1024) return bytes + ' B'
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
      return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
    }

    function displayFolderName(folder, t) {
      const key = 'folder_' + (folder.specialUse || '')
      const translated = t(key)
      return translated !== key ? translated : folder.name
    }

    function SettingsPage({ t, lang, standalone = false, onBack }) {
      const [state, setState] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState(false)
      const [email, setEmail] = useState('')
      const [password, setPassword] = useState('')
      const [busy, setBusy] = useState('')
      const [notice, setNotice] = useState(null)
      const [confirming, setConfirming] = useState(false)
      const emailInputRef = useRef(null)
      const disconnectButtonRef = useRef(null)
      const confirmCancelRef = useRef(null)

      async function refresh() {
        setLoading(true)
        setLoadError(false)
        try {
          const data = await requestApi('/state')
          setState(data.state)
          setEmail(data.state.email || '')
        } catch {
          setLoadError(true)
        } finally {
          setLoading(false)
        }
      }

      useEffect(() => {
        void refresh()
      }, [])

      useEffect(() => {
        function onStateChanged() { void refresh() }
        window.addEventListener('school-mail-state-changed', onStateChanged)
        return () => window.removeEventListener('school-mail-state-changed', onStateChanged)
      }, [])

      useEffect(() => {
        if (!confirming) return undefined
        const frame = window.requestAnimationFrame(() => confirmCancelRef.current?.focus())
        return () => window.cancelAnimationFrame(frame)
      }, [confirming])

      async function submit(event) {
        event.preventDefault()
        if (busy) return
        const cleanEmail = email.trim()
        if (!EMAIL_PATTERN.test(cleanEmail)) {
          setNotice({ kind: 'error', key: 'needEmail' })
          return
        }
        const cleanPassword = password.trim()
        const keepSaved = Boolean(state && state.configured && state.email.toLowerCase() === cleanEmail.toLowerCase())
        if (!cleanPassword && !keepSaved) {
          setNotice({ kind: 'error', key: 'needPassword' })
          return
        }
        setBusy('save')
        setNotice(null)
        try {
          const body = { email: cleanEmail }
          if (cleanPassword) body.password = cleanPassword
          const data = await requestApi('/connect', { method: 'POST', body: JSON.stringify(body) })
          setState(data.state)
          setEmail(data.state.email)
          setPassword('')
          setConfirming(false)
          setNotice({ kind: 'ok', key: 'savedOk' })
          window.dispatchEvent(new Event('school-mail-state-changed'))
        } catch (error) {
          setNotice({ kind: 'error', code: error.code, message: error.message })
        } finally {
          setBusy('')
        }
      }

      async function testConnection() {
        if (busy) return
        setBusy('test')
        setNotice(null)
        try {
          await requestApi('/test', { method: 'POST' })
          setNotice({ kind: 'ok', key: 'testedOk' })
        } catch (error) {
          setNotice({ kind: 'error', code: error.code, message: error.message })
        } finally {
          setBusy('')
        }
      }

      async function disconnect() {
        if (busy) return
        setBusy('disconnect')
        setNotice(null)
        let succeeded = false
        try {
          const data = await requestApi('/disconnect', { method: 'POST' })
          setState(data.state)
          setEmail('')
          setPassword('')
          setConfirming(false)
          setNotice({ kind: 'ok', key: 'disconnectedOk' })
          window.dispatchEvent(new Event('school-mail-state-changed'))
          succeeded = true
        } catch (error) {
          setNotice({ kind: 'error', code: error.code, message: error.message })
        } finally {
          setBusy('')
          focusSoon(succeeded ? emailInputRef : confirmCancelRef)
        }
      }

      const configured = Boolean(state && state.configured)
      const keepSaved = configured && email.trim().toLowerCase() === state.email.toLowerCase()
      const dirty = configured && (email.trim().toLowerCase() !== state.email.toLowerCase() || password.trim() !== '')
      const savedAt = formatSavedAt(state && state.updatedAt, lang)
      const sep = lang === 'zh' ? '：' : ': '
      const cancelDisconnect = () => {
        setConfirming(false)
        focusSoon(disconnectButtonRef)
      }

      const statusCard = h('section', { className: 'tjmail-card', 'aria-labelledby': 'tjmail-status-title', 'aria-busy': busy === 'test' || busy === 'disconnect' ? 'true' : undefined },
        h('div', { className: 'tjmail-status-head' },
          h('h3', { className: 'tjmail-card-title', id: 'tjmail-status-title' }, t('connectionTitle')),
          h('span', { className: 'tjmail-state' + (configured ? ' is-on' : ''), role: 'status' },
            h('span', { className: 'tjmail-dot', 'aria-hidden': 'true' }),
            t(configured ? 'connected' : 'notConnected')),
        ),
        configured
          ? h('div', { className: 'tjmail-meta' },
              h('div', null, h('span', null, t('emailLabel') + sep), h('strong', null, state.email)),
              h('div', null, h('span', null, t('serverLabel') + sep), h('strong', null, state.imapHost + ':' + state.imapPort + ' · TLS')),
              savedAt ? h('div', null, h('span', null, t('savedAtLabel') + sep), h('span', null, savedAt)) : null,
            )
          : h('p', { className: 'tjmail-help' }, t('noAccountHelp')),
        h('div', { className: 'tjmail-actions' },
          h('button', { type: 'button', className: 'tjmail-button', disabled: Boolean(busy), onClick: () => { void refresh() } }, t('refreshStatus')),
          configured && !confirming ? h('button', {
            type: 'button', className: 'tjmail-button', disabled: Boolean(busy) || dirty, onClick: testConnection,
            title: dirty ? t('dirtyHint') : undefined, 'aria-describedby': dirty ? 'tjmail-dirty-hint' : undefined,
          }, busy === 'test' ? t('testing') : t('test')) : null,
          configured && !confirming ? h('button', {
            type: 'button', ref: disconnectButtonRef, className: 'tjmail-button tjmail-button-danger', disabled: Boolean(busy),
            onClick: () => { setNotice(null); setConfirming(true) },
          }, t('disconnect')) : null,
          configured && confirming ? h('div', { className: 'tjmail-confirm', role: 'group', 'aria-label': t('confirmDisconnect') },
            h('p', { className: 'tjmail-help' }, t('confirmDisconnect')),
            h('div', { className: 'tjmail-actions' },
              h('button', { type: 'button', className: 'tjmail-button tjmail-button-danger', disabled: Boolean(busy), onClick: disconnect }, busy === 'disconnect' ? t('disconnecting') : t('confirm')),
              h('button', { type: 'button', ref: confirmCancelRef, className: 'tjmail-button', disabled: Boolean(busy), onClick: cancelDisconnect }, t('cancel')),
            ),
          ) : null,
        ),
        dirty ? h('p', { className: 'tjmail-help', id: 'tjmail-dirty-hint' }, t('dirtyHint')) : null,
      )

      const formCard = h('form', { className: 'tjmail-card tjmail-form', onSubmit: submit, noValidate: true, 'aria-labelledby': 'tjmail-form-title', 'aria-busy': busy === 'save' ? 'true' : undefined },
        h('h3', { className: 'tjmail-card-title', id: 'tjmail-form-title' }, t('formTitle')),
        h('p', { className: 'tjmail-help' }, t('formHint')),
        h('label', { className: 'tjmail-field', htmlFor: 'tjmail-email' },
          h('span', { className: 'tjmail-label' }, t('emailLabel')),
          h('input', {
            id: 'tjmail-email', ref: emailInputRef, name: 'email', type: 'email', className: 'tjmail-input',
            value: email, placeholder: t('emailPlaceholder'), autoComplete: 'username', autoCapitalize: 'none', spellCheck: false,
            disabled: Boolean(busy), onChange: event => setEmail(event.target.value), 'aria-describedby': 'tjmail-email-help',
          }),
        ),
        h('p', { className: 'tjmail-help', id: 'tjmail-email-help' }, t('emailHelp')),
        h('label', { className: 'tjmail-field', htmlFor: 'tjmail-password' },
          h('span', { className: 'tjmail-label' }, t('passwordLabel')),
          h('input', {
            id: 'tjmail-password', name: 'password', type: 'password', className: 'tjmail-input',
            value: password, placeholder: keepSaved ? t('passwordPlaceholderKeep') : t('passwordPlaceholderNew'),
            autoComplete: 'current-password', disabled: Boolean(busy),
            onChange: event => setPassword(event.target.value), 'aria-describedby': 'tjmail-password-help',
          }),
        ),
        h('p', { className: 'tjmail-help', id: 'tjmail-password-help' }, t('passwordHelp')),
        h('div', { className: 'tjmail-actions' },
          h('button', { type: 'submit', className: 'tjmail-button tjmail-button-primary', disabled: Boolean(busy) }, busy === 'save' ? t('saving') : t('save')),
        ),
      )

      const guideCard = h('section', { className: 'tjmail-card tjmail-guide', 'aria-labelledby': 'tjmail-guide-title' },
        h('h3', { className: 'tjmail-card-title', id: 'tjmail-guide-title' }, t('guideTitle')),
        h('ol', { className: 'tjmail-steps' },
          h('li', null,
            t('guide1'),
            h('a', { className: 'tjmail-link', href: 'https://mail.tongji.edu.cn/coremail/', target: '_blank', rel: 'noopener noreferrer' }, t('openWebmail')),
            t('guide1After'),
          ),
          h('li', null, t('guide2')),
          h('li', null, t('guide3')),
          h('li', null, t('guide4')),
        ),
        h('p', { className: 'tjmail-footer-note' }, t('privacyNote')),
      )

      return h('div', { className: 'tjmail-page' + (standalone ? ' is-standalone' : '') },
        h('style', null, CSS),
        h('div', { className: 'tjmail-inner' },
          h('header', { className: 'tjmail-head' },
            h('div', { className: 'tjmail-head-row' },
              h('div', { className: 'tjmail-head-copy' },
                h('h2', { className: 'tjmail-title' }, t('title')),
                h('p', { className: 'tjmail-lead' }, t('lead')),
              ),
              onBack ? h('button', { type: 'button', className: 'tjmail-button', onClick: onBack }, t('backToMail')) : null,
            ),
          ),
          notice ? h('div', {
            className: 'tjmail-notice tjmail-notice-' + notice.kind,
            role: notice.kind === 'error' ? 'alert' : 'status',
          }, noticeText(t, notice)) : null,
          loading
            ? h('p', { className: 'tjmail-loading', role: 'status' }, t('loading'))
            : loadError
              ? h('section', { className: 'tjmail-card tjmail-load-error', role: 'alert' },
                  h('p', null, t('loadFailed')),
                  h('button', { type: 'button', className: 'tjmail-button', onClick: () => { void refresh() } }, t('retry')),
                )
              : h(React.Fragment, null, statusCard, formCard, guideCard),
        ),
      )
    }

    function parseSender(from) {
      const raw = String(from ?? '').trim()
      const match = /^(.*?)\s*<([^<>]+)>\s*$/u.exec(raw)
      const email = String(match ? match[2] : raw).trim().toLowerCase()
      let name = match ? match[1].trim().replace(/^"(.*)"$/u, '$1') : ''
      if (!name) name = email || raw || '—'
      return { key: email || raw || '—', name, email }
    }

    function linkifyBody(text, t) {
      const pattern = /(?:https?:\/\/|www\.)[^\s<>"'，。；：！？、]+/giu
      const nodes = []
      let last = 0
      let order = 0
      function addText(value) {
        if (!value) return
        nodes.push(h(React.Fragment, { key: 'tjmail-body-' + (order++) }, value))
      }
      for (const match of text.matchAll(pattern)) {
        const raw = match[0]
        let end = raw.length
        while (end > 0) {
          const char = raw[end - 1]
          if ('.,;:!?。，；：！？、）】》」』'.includes(char)) {
            end -= 1
            continue
          }
          if (char === ')' && raw.slice(0, end).split('(').length < raw.slice(0, end).split(')').length) {
            end -= 1
            continue
          }
          if (char === ']' && raw.slice(0, end).split('[').length < raw.slice(0, end).split(']').length) {
            end -= 1
            continue
          }
          if (char === '}' && raw.slice(0, end).split('{').length < raw.slice(0, end).split('}').length) {
            end -= 1
            continue
          }
          break
        }
        const candidate = raw.slice(0, end)
        if (!candidate) continue
        addText(text.slice(last, match.index))
        let href = candidate
        if (/^www\./iu.test(href)) href = 'https://' + href
        let valid = true
        try {
          const parsed = new URL(href)
          valid = parsed.protocol === 'http:' || parsed.protocol === 'https:'
        } catch {
          valid = false
        }
        if (valid) {
          nodes.push(h('a', {
            key: 'tjmail-body-' + (order++),
            className: 'tjmail-body-link',
            href,
            target: '_blank',
            rel: 'noopener noreferrer',
            title: t('openLinkInBrowser'),
          }, candidate))
        } else {
          addText(candidate)
        }
        addText(raw.slice(end))
        last = match.index + raw.length
      }
      addText(text.slice(last))
      return nodes
    }

    function MailboxView({ t, lang, account, onOpenSettings, compact = false }) {
      const [folders, setFolders] = useState(null)
      const [foldersError, setFoldersError] = useState(null)
      const [folder, setFolder] = useState('INBOX')
      const [messages, setMessages] = useState([])
      const [total, setTotal] = useState(0)
      const [hasMore, setHasMore] = useState(false)
      const [listLoading, setListLoading] = useState(true)
      const [loadingMore, setLoadingMore] = useState(false)
      const [listError, setListError] = useState(null)
      const [searchInput, setSearchInput] = useState('')
      const [activeSearch, setActiveSearch] = useState('')
      const [unreadOnly, setUnreadOnly] = useState(false)
      const [viewMode, setViewMode] = useState('folder')
      const [selectedSender, setSelectedSender] = useState(null)
      const [summary, setSummary] = useState(null)
      const [summaryLoading, setSummaryLoading] = useState(true)
      const [summaryError, setSummaryError] = useState(null)
      const [selectedUid, setSelectedUid] = useState(null)
      const [selectedFolder, setSelectedFolder] = useState(null)
      const [message, setMessage] = useState(null)
      const [messageLoading, setMessageLoading] = useState(false)
      const [messageError, setMessageError] = useState(null)
      const mounted = useRef(true)
      const listSeq = useRef(0)
      const messageSeq = useRef(0)
      const summarySeq = useRef(0)

      function errorText(error) {
        return noticeText(t, { code: error?.code, message: error?.message })
      }

      async function loadFolders() {
        try {
          const data = await requestApi('/folders')
          if (!mounted.current) return
          setFolders(data.folders || [])
          setFoldersError(null)
        } catch (error) {
          if (!mounted.current) return
          setFoldersError(error)
        }
      }

      async function loadSummary() {
        const seq = ++summarySeq.current
        setSummaryLoading(true)
        setSummaryError(null)
        try {
          const data = await requestApi('/summary')
          if (seq !== summarySeq.current) return
          setSummary(data.summary)
          window.dispatchEvent(new Event('school-mail-unread-refresh'))
        } catch (error) {
          if (seq !== summarySeq.current) return
          setSummaryError(error)
        } finally {
          if (seq === summarySeq.current) setSummaryLoading(false)
        }
      }

      async function openMessage(folderName, uid, removeFromUnreadList = false) {
        const seq = ++messageSeq.current
        setSelectedUid(uid)
        setSelectedFolder(folderName)
        setMessage(null)
        setMessageError(null)
        setMessageLoading(true)
        try {
          const data = await requestApi('/read', {
            method: 'POST',
            body: JSON.stringify({ folder: folderName, uid, maxBodyChars: 30000 }),
          })
          const opened = data.message
          if (seq !== messageSeq.current) {
            if (mounted.current && opened && opened.markedRead) {
              window.dispatchEvent(new Event('school-mail-unread-refresh'))
              void loadSummary()
            }
            return
          }
          setMessage(opened)
          if (opened && opened.markedRead) applyAutoRead(folderName, uid, opened.flags, removeFromUnreadList)
        } catch (error) {
          if (seq !== messageSeq.current) return
          setMessageError(error)
        } finally {
          if (seq === messageSeq.current) setMessageLoading(false)
        }
      }

      function applyAutoRead(folderName, uid, resultFlags, removeFromUnreadList) {
        if (!mounted.current) return
        const flags = flagsWithSeen(resultFlags)
        setMessages(previous => applyAutoReadToMessages(previous, folderName, uid, flags, removeFromUnreadList))
        if (removeFromUnreadList) setTotal(previous => Math.max(0, previous - 1))
        setSummary(previous => applyAutoReadToSummary(previous, folderName, uid, flags))
        window.dispatchEvent(new Event('school-mail-unread-refresh'))
        void loadSummary()
      }

      async function loadMailbox(folderName, query, unread, append = false) {
        const seq = ++listSeq.current
        if (!append) {
          messageSeq.current += 1
          setListLoading(true)
          setListError(null)
          setMessages([])
          setTotal(0)
          setHasMore(false)
          setSelectedUid(null)
          setSelectedFolder(null)
          setMessage(null)
          setMessageError(null)
          setMessageLoading(false)
          setActiveSearch(query)
        } else {
          setLoadingMore(true)
          setListError(null)
        }
        try {
          let data
          if (query) {
            data = await requestApi('/search', {
              method: 'POST',
              body: JSON.stringify({ folder: folderName, query, unseen: unread, limit: 30 }),
            })
          } else {
            const body = { folder: folderName, limit: 20, unreadOnly: unread }
            if (append) {
              const oldest = messages[messages.length - 1]?.uid
              if (oldest === undefined) {
                setLoadingMore(false)
                return
              }
              body.beforeUid = oldest
            }
            data = await requestApi('/list', { method: 'POST', body: JSON.stringify(body) })
          }
          if (seq !== listSeq.current) return
          const result = data.result
          if (append) {
            setMessages(previous => {
              const existing = new Set(previous.map(item => item.uid))
              return previous.concat((result.messages || []).filter(item => !existing.has(item.uid)))
            })
            setTotal(previous => result.total ?? previous)
            setHasMore(Boolean(result.hasMore))
          } else {
            setMessages(result.messages || [])
            setTotal(result.total ?? 0)
            setHasMore(Boolean(result.hasMore))
            if (!compact && result.messages && result.messages.length > 0) {
              void openMessage(folderName, result.messages[0].uid, unread)
            }
          }
        } catch (error) {
          if (seq !== listSeq.current) return
          setListError(error)
        } finally {
          if (seq === listSeq.current) {
            setListLoading(false)
            setLoadingMore(false)
          }
        }
      }

      useEffect(() => {
        mounted.current = true
        void loadFolders()
        void loadSummary()
        void loadMailbox('INBOX', '', false, false)
        return () => {
          mounted.current = false
          listSeq.current += 1
          messageSeq.current += 1
          summarySeq.current += 1
        }
      }, [])

      function refreshMailbox() {
        if (listLoading || loadingMore) return
        void loadFolders()
        void loadSummary()
        if (viewMode === 'folder') void loadMailbox(folder, activeSearch, unreadOnly, false)
      }

      function selectFolder(name) {
        if (listLoading || loadingMore) return
        setViewMode('folder')
        setSelectedSender(null)
        setFolder(name)
        setSearchInput('')
        setUnreadOnly(false)
        void loadMailbox(name, '', false, false)
      }

      function submitSearch(event) {
        event.preventDefault()
        if (listLoading || loadingMore) return
        void loadMailbox(folder, searchInput.trim(), unreadOnly, false)
      }

      function changeUnread(event) {
        const next = event.target.checked
        setUnreadOnly(next)
        void loadMailbox(folder, activeSearch, next, false)
      }

      function loadMore() {
        if (activeSearch || listLoading || loadingMore) return
        void loadMailbox(folder, '', unreadOnly, true)
      }

      function backToMessages() {
        messageSeq.current += 1
        setSelectedUid(null)
        setSelectedFolder(null)
        setMessage(null)
        setMessageError(null)
        setMessageLoading(false)
      }

      const summaryMode = viewMode === 'summary'
      const summaryMessages = summary && Array.isArray(summary.messages)
        ? summary.messages.slice().sort((a, b) => {
            const byDate = String(b.date ?? '').localeCompare(String(a.date ?? ''))
            return byDate !== 0 ? byDate : b.uid - a.uid
          })
        : []
      const senderMap = new Map()
      for (const item of summaryMessages) {
        const sender = parseSender(item.from)
        let group = senderMap.get(sender.key)
        if (!group) {
          group = { key: sender.key, name: sender.name, email: sender.email, count: 0, unread: 0, latestDate: '', messages: [] }
          senderMap.set(sender.key, group)
        }
        group.count += 1
        if (isMessageUnread(item)) group.unread += 1
        group.messages.push(item)
        if (String(item.date ?? '') > group.latestDate) group.latestDate = item.date ?? ''
      }
      const senderGroups = [...senderMap.values()].sort((a, b) =>
        (b.unread - a.unread) || String(b.latestDate).localeCompare(String(a.latestDate)) || a.name.localeCompare(b.name, 'zh-CN'))
      const activeSenderGroup = summaryMode && selectedSender ? senderGroups.find(group => group.key === selectedSender) : null
      const summaryFiltered = selectedSender ? (activeSenderGroup ? activeSenderGroup.messages : []) : summaryMessages

      function selectSummarySender(key) {
        setViewMode('summary')
        setSelectedSender(key)
        listSeq.current += 1
        setListLoading(false)
        setLoadingMore(false)
        setListError(null)
        const selected = key ? (senderGroups.find(group => group.key === key)?.messages ?? []) : summaryMessages
        if (selected.length > 0) {
          void openMessage(selected[0].folder, selected[0].uid, false)
        } else {
          messageSeq.current += 1
          setSelectedUid(null)
          setSelectedFolder(null)
          setMessage(null)
          setMessageError(null)
          setMessageLoading(false)
        }
      }

      const folderContent = foldersError
        ? h(React.Fragment, null,
            h('div', { className: 'tjmail-notice tjmail-notice-error', role: 'alert' }, errorText(foldersError)),
            h('button', { type: 'button', className: 'tjmail-button', onClick: () => { setFoldersError(null); void loadFolders() } }, t('retry')),
          )
        : folders === null
          ? h('p', { className: 'tjmail-help', role: 'status' }, t('loadingFolders'))
          : folders.length === 0
            ? h('p', { className: 'tjmail-help' }, t('noFolders'))
            : h('div', { className: 'tjmail-folder-list' },
                folders.map(item => h('button', {
                  key: item.name,
                  type: 'button',
                  className: 'tjmail-folder' + (viewMode === 'folder' && item.name === folder ? ' is-active' : ''),
                  'aria-current': viewMode === 'folder' && item.name === folder ? 'true' : undefined,
                  disabled: listLoading || loadingMore,
                  onClick: () => selectFolder(item.name),
                }, displayFolderName(item, t))),
              )

      const listErrorNotice = listError
        ? h(React.Fragment, null,
            h('div', { className: 'tjmail-notice tjmail-notice-error', role: 'alert' }, errorText(listError)),
            h('button', {
              type: 'button', className: 'tjmail-button',
              onClick: () => { void loadMailbox(folder, activeSearch, unreadOnly, false) },
            }, t('retry')),
          )
        : null

      const countText = activeSearch
        ? (lang === 'zh'
            ? `搜索「${activeSearch.length > 40 ? activeSearch.slice(0, 39) + '…' : activeSearch}」：共 ${total} 封`
            : `${total} results for “${activeSearch.length > 40 ? activeSearch.slice(0, 39) + '…' : activeSearch}”`)
        : (lang === 'zh' ? `共 ${total} 封邮件` : `${total} messages`)

      let summaryContent
      if (summary === null) {
        summaryContent = summaryLoading
          ? h('p', { className: 'tjmail-help', role: 'status' }, t('loadingMessages'))
          : h(React.Fragment, null,
              h('div', { className: 'tjmail-notice tjmail-notice-error', role: 'alert' }, errorText(summaryError)),
              h('button', { type: 'button', className: 'tjmail-button', onClick: () => { void loadSummary() } }, t('retry')),
            )
      } else {
        const allActive = summaryMode && selectedSender === null
        summaryContent = h(React.Fragment, null,
          summaryError ? h('div', { className: 'tjmail-notice tjmail-notice-error', role: 'alert' }, errorText(summaryError)) : null,
          h('div', { className: 'tjmail-sender-list', role: 'group', 'aria-label': t('summaryTitle') },
            h('button', {
              type: 'button',
              className: 'tjmail-sender is-all' + (allActive ? ' is-active' : ''),
              'aria-current': allActive ? 'true' : undefined,
              onClick: () => selectSummarySender(null),
            },
              h('span', { className: 'tjmail-sender-head' },
                h('span', { className: 'tjmail-sender-name' }, t('summaryAll')),
                summary.unread > 0 ? h('span', { className: 'tjmail-unread-badge' }, String(summary.unread)) : null,
              ),
              h('span', { className: 'tjmail-sender-meta' },
                lang === 'zh'
                  ? `收件箱 ${summary.inbox.total} · 垃圾邮件 ${summary.junk.total}`
                  : `Inbox ${summary.inbox.total} · Junk ${summary.junk.total}`,
              ),
            ),
            senderGroups.map(group => {
              const active = summaryMode && selectedSender === group.key
              return h('button', {
                key: group.key,
                type: 'button',
                className: 'tjmail-sender' + (active ? ' is-active' : ''),
                'aria-current': active ? 'true' : undefined,
                onClick: () => selectSummarySender(group.key),
              },
                h('span', { className: 'tjmail-sender-head' },
                  h('span', { className: 'tjmail-sender-name' }, group.name),
                  group.unread > 0 ? h('span', { className: 'tjmail-unread-badge' }, String(group.unread)) : null,
                ),
                h('span', { className: 'tjmail-sender-meta' },
                  `${group.email && group.email !== group.name ? group.email + ' · ' : ''}${group.count}${lang === 'zh' ? ' 封' : ''}${group.latestDate ? ' · ' + group.latestDate.slice(0, 10) : ''}`,
                ),
              )
            }),
          ),
          summary.inbox.truncated || summary.junk.truncated
            ? h('p', { className: 'tjmail-help' }, t('summaryTruncated'))
            : null,
        )
      }

      const visibleMessages = summaryMode ? summaryFiltered : messages
      let listMetaText = countText
      if (summaryMode && summary) {
        const label = selectedSender ? (activeSenderGroup ? activeSenderGroup.name : selectedSender) : t('summaryAll')
        listMetaText = lang === 'zh'
          ? `汇总「${label}」：${summaryFiltered.length} 封`
          : `${summaryFiltered.length} messages from “${label}”`
      }
      const showListMeta = summaryMode ? Boolean(summary) : (!listError || messages.length > 0)

      let messagesContent
      if (summaryMode ? (summary === null && summaryLoading) : listLoading) {
        messagesContent = h('p', { className: 'tjmail-empty', role: 'status' }, t('loadingMessages'))
      } else if ((summaryMode && summary === null) || (!summaryMode && listError && messages.length === 0)) {
        messagesContent = null
      } else if (visibleMessages.length === 0) {
        messagesContent = h('p', { className: 'tjmail-empty' }, t(
          summaryMode ? (selectedSender ? 'noMessages' : 'summaryNoMessages') : (activeSearch ? 'noSearchResults' : 'noMessages'),
        ))
      } else {
        messagesContent = h(React.Fragment, null,
          h('ul', { className: 'tjmail-message-list', 'aria-label': t('messagesTitle') },
            visibleMessages.map(item => {
              const unread = isMessageUnread(item)
              const itemFolder = item.folder || folder
              const current = item.uid === selectedUid && itemFolder === selectedFolder
              return h('li', { key: itemFolder + ':' + item.uid, className: 'tjmail-message-li' },
                h('button', {
                  type: 'button',
                  className: 'tjmail-message' + (current ? ' is-active' : '') + (unread ? ' is-unread' : ''),
                  'aria-current': current ? 'true' : undefined,
                  onClick: () => { if (!current) void openMessage(itemFolder, item.uid, !summaryMode && unreadOnly) },
                },
                  h('span', { className: 'tjmail-message-top' },
                    unread ? h('span', { className: 'tjmail-unread-badge' }, t('statusUnread')) : null,
                    h('span', { className: 'tjmail-message-from' }, item.from || '—'),
                    h('span', { className: 'tjmail-message-date' }, item.date || ''),
                  ),
                  h('span', { className: 'tjmail-message-subject' }, item.subject || t('noSubject')),
                ),
              )
            }),
          ),
          !summaryMode && hasMore && !activeSearch
            ? h('button', { type: 'button', className: 'tjmail-button tjmail-load-more', disabled: loadingMore, onClick: loadMore }, loadingMore ? t('loadingMore') : t('loadMore'))
            : null,
          !summaryMode && activeSearch && hasMore ? h('p', { className: 'tjmail-help' }, t('searchLimitHint')) : null,
        )
      }

      let readerContent
      if (!selectedUid) {
        readerContent = h('p', { className: 'tjmail-empty' }, t('chooseMessage'))
      } else if (messageLoading) {
        readerContent = h('p', { className: 'tjmail-empty', role: 'status' }, t('loadingMessage'))
      } else if (messageError) {
        readerContent = h(React.Fragment, null,
          h('div', { className: 'tjmail-notice tjmail-notice-error', role: 'alert' }, errorText(messageError)),
          h('button', { type: 'button', className: 'tjmail-button', onClick: () => { if (selectedFolder) void openMessage(selectedFolder, selectedUid, !summaryMode && unreadOnly) } }, t('retry')),
        )
      } else if (!message) {
        readerContent = h('p', { className: 'tjmail-empty' }, t('chooseMessage'))
      } else {
        const unread = isMessageUnread(message)
        const sep = lang === 'zh' ? '：' : ': '
        const attachments = message.attachments || []
        readerContent = h(React.Fragment, null,
          h('h3', { className: 'tjmail-reader-subject' }, message.subject || t('noSubject')),
          h('div', { className: 'tjmail-reader-meta' },
            h('div', null, h('span', null, t('fromLabel') + sep), h('strong', null, message.from || '—')),
            message.to ? h('div', null, h('span', null, t('toLabel') + sep), h('strong', null, message.to)) : null,
            message.cc ? h('div', null, h('span', null, t('ccLabel') + sep), h('strong', null, message.cc)) : null,
            h('div', null, h('span', null, t('dateLabel') + sep), h('span', null, (message.date || '—') + (lang === 'zh' ? '（北京时间）' : ''))),
            h('div', null, h('span', null, t('statusLabel') + sep), h('span', null, unread ? t('statusUnread') : t('statusRead'))),
          ),
          h('p', { className: 'tjmail-reader-note' }, t('autoReadHint')),
          h('div', { className: 'tjmail-body' }, message.body && message.body.trim() ? linkifyBody(message.body, t) : t('emptyBody')),
          message.truncated ? h('p', { className: 'tjmail-reader-note' }, t('bodyTruncated')) : null,
          attachments.length > 0
            ? h('div', { className: 'tjmail-attachments' },
                h('h4', { className: 'tjmail-attachments-title' }, t('attachmentsLabel') + ' (' + attachments.length + ')'),
                h('ul', { className: 'tjmail-attachment-list' },
                  attachments.map(attachment => h('li', { key: attachment.index, className: 'tjmail-attachment' },
                    `${attachment.index}. ${attachment.filename} `,
                    h('span', null, `· ${attachment.contentType || 'application/octet-stream'}${attachment.size !== undefined ? ', ' + formatFileSize(attachment.size) : ''}${attachment.disposition === 'inline' ? (lang === 'zh' ? '，内嵌' : ', inline') : ''}`),
                  )),
                ),
                h('p', { className: 'tjmail-reader-note' }, t('attachmentsHint')),
              )
            : null,
        )
      }
      const readerNode = compact
        ? h(React.Fragment, null,
            h('div', { className: 'tjmail-reader-back-row' },
              h('button', { type: 'button', className: 'tjmail-button', onClick: backToMessages }, t('backToMessages')),
            ),
            readerContent,
          )
        : readerContent

      return h('div', { className: 'tjmail-page is-standalone' },
        h('style', null, CSS),
        h('div', { className: 'tjmail-mail-shell' },
          h('header', { className: 'tjmail-mail-head' },
            h('div', { className: 'tjmail-mail-heading' },
              h('h2', { className: 'tjmail-title' }, t('title')),
              h('p', { className: 'tjmail-mail-account' },
                h('span', { className: 'tjmail-state is-on' },
                  h('span', { className: 'tjmail-dot', 'aria-hidden': 'true' }),
                  t('connected')),
                h('strong', null, account.email),
              ),
            ),
            h('div', { className: 'tjmail-actions' },
              h('button', { type: 'button', className: 'tjmail-button', disabled: listLoading || loadingMore || summaryLoading, onClick: refreshMailbox }, t('mailRefresh')),
              h('button', { type: 'button', className: 'tjmail-button', onClick: onOpenSettings }, t('accountSettings')),
            ),
          ),
          h('div', { className: 'tjmail-mail-layout' + (compact ? ' is-compact' : '') + (compact && selectedUid ? ' has-reader' : '') },
            h('aside', { className: 'tjmail-card tjmail-pane tjmail-folders-pane', 'aria-label': t('foldersTitle') },
              h('h3', { className: 'tjmail-pane-title' }, t('foldersTitle')),
              folderContent,
            ),
            h('aside', { className: 'tjmail-card tjmail-pane tjmail-summary-pane', 'aria-label': t('summaryTitle'), 'aria-busy': summaryLoading ? 'true' : undefined },
              h('h3', { className: 'tjmail-pane-title' }, t('summaryTitle')),
              h('p', { className: 'tjmail-help' }, t('summarySubtitle')),
              summaryContent,
            ),
            h('section', { className: 'tjmail-card tjmail-pane tjmail-messages-pane', 'aria-label': t('messagesTitle') },
              summaryMode
                ? h('p', { className: 'tjmail-help' }, t('summarySubtitle'))
                : h(React.Fragment, null,
                    h('form', { className: 'tjmail-search', role: 'search', onSubmit: submitSearch },
                      h('input', {
                        type: 'search', className: 'tjmail-input', value: searchInput,
                        placeholder: t('searchPlaceholder'), 'aria-label': t('searchPlaceholder'),
                        disabled: listLoading || loadingMore,
                        onChange: event => setSearchInput(event.target.value),
                      }),
                      h('button', { type: 'submit', className: 'tjmail-button', disabled: listLoading || loadingMore }, t('searchSubmit')),
                    ),
                    h('label', { className: 'tjmail-filter' },
                      h('input', { type: 'checkbox', checked: unreadOnly, disabled: listLoading || loadingMore, onChange: changeUnread }),
                      t('unreadOnly'),
                    ),
                  ),
              showListMeta ? h('p', { className: 'tjmail-list-meta' }, listMetaText) : null,
              summaryMode ? null : listErrorNotice,
              messagesContent,
            ),
            h('section', { className: 'tjmail-card tjmail-pane tjmail-reader tjmail-reader-pane', 'aria-label': t('readerTitle') },
              readerNode,
            ),
          ),
        ),
      )
    }

    function SchoolMailPanel({ t, lang, compact = false }) {
      const [account, setAccount] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState(false)
      const [showSettings, setShowSettings] = useState(false)
      const requestSeq = useRef(0)
      const loadedOnce = useRef(false)

      async function reloadAccount(fromChange = false) {
        const seq = ++requestSeq.current
        try {
          const data = await requestApi('/state')
          if (seq !== requestSeq.current) return
          loadedOnce.current = true
          setAccount(data.state)
          setLoadError(false)
          setLoading(false)
          if (fromChange) setShowSettings(!data.state.configured)
          else if (data.state.configured) setShowSettings(false)
        } catch {
          if (seq !== requestSeq.current) return
          if (!loadedOnce.current) setLoadError(true)
          setLoading(false)
        }
      }

      useEffect(() => {
        void reloadAccount()
        function onStateChanged() { void reloadAccount(true) }
        window.addEventListener('school-mail-state-changed', onStateChanged)
        return () => {
          requestSeq.current += 1
          window.removeEventListener('school-mail-state-changed', onStateChanged)
        }
      }, [])

      if (loading) {
        return h('div', { className: 'tjmail-page is-standalone' },
          h('style', null, CSS),
          h('div', { className: 'tjmail-inner' },
            h('p', { className: 'tjmail-loading', role: 'status' }, t('loading')),
          ),
        )
      }
      if (loadError) {
        return h('div', { className: 'tjmail-page is-standalone' },
          h('style', null, CSS),
          h('div', { className: 'tjmail-inner' },
            h('section', { className: 'tjmail-card tjmail-load-error', role: 'alert' },
              h('p', null, t('loadFailed')),
              h('button', {
                type: 'button', className: 'tjmail-button',
                onClick: () => { setLoading(true); setLoadError(false); void reloadAccount() },
              }, t('retry')),
            ),
          ),
        )
      }
      if (!account || !account.configured || showSettings) {
        return h(SettingsPage, {
          t, lang, standalone: true,
          onBack: account && account.configured ? () => setShowSettings(false) : undefined,
        })
      }
      return h(MailboxView, {
        t, lang, account, compact,
        onOpenSettings: () => setShowSettings(true),
      })
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs'],
      __test: { linkifyBody, applyAutoReadToMessages, applyAutoReadToSummary },
      apply(ctx) {
        ctx.effect(() => {
          const stopZh = ctx.locale.register(NS, 'zh', STRINGS.zh)
          const stopEn = ctx.locale.register(NS, 'en', STRINGS.en)
          return () => { stopZh(); stopEn() }
        }, 'school-mail: UI dictionaries')
        const translate = ctx.locale.bind(NS)
        const getLanguage = () => ctx.locale.getLocale().active.toLowerCase().startsWith('zh') ? 'zh' : 'en'

        let unreadSnapshot = { total: 0, inbox: 0, junk: 0, configured: false, loaded: false }
        const unreadListeners = new Set()
        let unreadRequestInFlight = false
        let unreadRequestAgain = false

        function publishUnread(next) {
          unreadSnapshot = next
          for (const listener of [...unreadListeners]) listener(unreadSnapshot)
        }

        function subscribeUnread(listener) {
          unreadListeners.add(listener)
          return () => { unreadListeners.delete(listener) }
        }

        async function refreshUnread() {
          if (unreadRequestInFlight) {
            unreadRequestAgain = true
            return
          }
          unreadRequestInFlight = true
          try {
            const data = await requestApi('/unread')
            publishUnread({
              configured: data.configured === true,
              inbox: Number(data.inbox) || 0,
              junk: Number(data.junk) || 0,
              total: Number(data.total) || 0,
              loaded: true,
            })
          } catch {
            // Keep the last known badge; a later focus, interval, or event retries.
          } finally {
            unreadRequestInFlight = false
            if (unreadRequestAgain) {
              unreadRequestAgain = false
              void refreshUnread()
            }
          }
        }

        function UnreadBadge({ wide }) {
          const [snapshot, setSnapshot] = useState(unreadSnapshot)
          const [, forceLocale] = React.useReducer(value => value + 1, 0)
          useEffect(() => {
            let active = true
            const unsubscribe = subscribeUnread(next => { if (active) setSnapshot(next) })
            const refresh = () => { if (active) void refreshUnread() }
            const unsubscribeLocale = ctx.locale.subscribe(() => forceLocale())
            void refreshUnread()
            const timer = window.setInterval(refresh, 60_000)
            window.addEventListener('focus', refresh)
            window.addEventListener('school-mail-state-changed', refresh)
            window.addEventListener('school-mail-unread-refresh', refresh)
            return () => {
              active = false
              unsubscribe()
              unsubscribeLocale()
              window.clearInterval(timer)
              window.removeEventListener('focus', refresh)
              window.removeEventListener('school-mail-state-changed', refresh)
              window.removeEventListener('school-mail-unread-refresh', refresh)
            }
          }, [])
          if (!snapshot || snapshot.total <= 0) return null
          const lang = getLanguage()
          const template = STRINGS[lang]?.unreadSidebarLabel ?? STRINGS.zh.unreadSidebarLabel
          const count = snapshot.total > 99 ? '99+' : String(snapshot.total)
          const label = template.replace('{count}', count)
          return h('span', {
            className: 'tjmail-side-badge' + (wide ? '' : ' is-rail'),
            title: label,
            'aria-label': label,
          }, count)
        }

        function localizedComponent(render) {
          return function LocalizedSchoolMailPage() {
            const [, force] = React.useReducer(value => value + 1, 0)
            useEffect(() => ctx.locale.subscribe(() => force()), [])
            const lang = getLanguage()
            const t = key => {
              const local = STRINGS[lang] && STRINGS[lang][key]
              return local !== undefined ? local : translate(key)
            }
            return render(t, lang)
          }
        }
        const LocalizedSettingsPage = localizedComponent((t, lang) => h(SettingsPage, { t, lang }))
        const LocalizedPanelPage = localizedComponent((t, lang) => h(SchoolMailPanel, { t, lang }))
        const LocalizedRightbarPage = localizedComponent((t, lang) => h('div', { className: 'tjmail-rightbar' }, h(SchoolMailPanel, { t, lang, compact: true })))
        const RIGHTBAR_TAB_ID = '@local/dsh-school-mail/rightbar'

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: RIGHTBAR_TAB_ID,
          kind: 'school-mail',
          title: () => translate('panel'),
          guide: [{
            id: 'open',
            order: 30,
            title: () => translate('panel'),
            description: () => translate('rightbarGuideDescription'),
            icon: PanelIcon,
          }],
        }), 'school-mail: right sidebar tab type')

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'school-mail',
          order: 30,
          label: () => translate('nav'),
        }, LocalizedSettingsPage))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: 'school-mail',
        }, LocalizedPanelPage))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'school-mail', order: 7,
          label: () => translate('panel'),
        }, PanelIcon))
        ctx.slots.inject('sidebar.panellist.trailing', () => ctx.slots.register({
          name: 'sidebar.panellist.trailing', id: 'school-mail',
        }, UnreadBadge))
        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab', key: RIGHTBAR_TAB_ID,
        }, LocalizedRightbarPage))
      },
    }
  },
})
