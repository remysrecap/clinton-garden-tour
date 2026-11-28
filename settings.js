const closeSettings = (() => {
    const dialog = document.getElementById('settings');
    const trigger = document.getElementById('openSettings');
    const desktop = matchMedia('(min-width: 681px)');
    function showPanel() {
        if (desktop.matches) dialog.show();
        else dialog.showModal();
    }
    let closing;

    function close() {
        if (closing) return closing;
        if (!dialog.open) return Promise.resolve();
        dialog.style.setProperty('--filter-close-from', getComputedStyle(dialog).transform);
        document.body.classList.remove('filters-open');
        dialog.classList.add('settings-closing');
        const motion = dialog.getAnimations().find(animation => animation.animationName === 'filters-leave');
        closing = Promise.resolve(motion?.finished).catch(() => {}).then(() => {
            dialog.close();
            dialog.classList.remove('settings-closing');
            dialog.style.removeProperty('--filter-close-from');
            trigger.setAttribute('aria-expanded', 'false');
            trigger.focus({preventScroll:true});
            closing = null;
        });
        return closing;
    }

    trigger.addEventListener('click', () => {
        if (dialog.open) return close();
        showPanel();
        document.body.classList.add('filters-open');
        dialog.querySelector('.settings-body').scrollTop = 0;
        trigger.setAttribute('aria-expanded', 'true');
    });
    desktop.addEventListener('change', () => {
        if (!dialog.open || closing) return;
        const focus = document.activeElement;
        dialog.close();
        showPanel();
        if (dialog.contains(focus)) focus.focus({preventScroll:true});
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && desktop.matches && dialog.open && !event.defaultPrevented) {
            event.preventDefault();
            close();
        }
    });
    for (const type of ['submit', 'cancel']) {
        dialog.addEventListener(type, event => {
            event.preventDefault();
            close();
        });
    }
    const outside = event => {
        const box = dialog.getBoundingClientRect();
        return event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom;
    };
    let backdropPress = false;
    dialog.addEventListener('pointerdown', event => {
        backdropPress = event.target === dialog && outside(event);
    });
    dialog.addEventListener('click', event => {
        if (backdropPress && event.target === dialog && outside(event)) close();
        backdropPress = false;
    });
    return close;
})();
