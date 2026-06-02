// 入口初始化
document.addEventListener('DOMContentLoaded', () => {
    // 暗色模式初始化
    if (isDarkMode) applyDarkMode(true);

    // 全局事件委托：确保任何情况下点击都生效
    document.addEventListener('click', function(e) {
        // 帮助按钮
        const helpBtn = e.target.closest('#helpBtn');
        if (helpBtn) {
            e.stopPropagation();
            const modal = document.getElementById('helpModal');
            if (modal) modal.classList.add('show');
            return;
        }
        // 添加好友按钮 — 聚焦顶部搜索栏
        const addBtn = e.target.closest('.add-friend-btn');
        if (addBtn) {
            e.stopPropagation();
            switchFriendTab('contacts');
            focusFriendSearch();
            return;
        }
    });

    loadAMap();
    loadCurrentUser();
    loadHotCities();
    renderQuickPrompts();

    document.getElementById('sendBtn').onclick = () => sendMessage();
    document.getElementById('messageInput').onkeypress = (e) => { if (e.key === 'Enter') sendMessage(); };

    window.addEventListener('beforeunload', () => {
        if (abortController) abortController.abort();
    });

    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => {
            const active = document.activeElement;
            if (active.tagName === 'INPUT') {
                active.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });
    }
});
