const closeSettings = (() => {
    const dialog = document.getElementById('settings');
    const trigger = document.getElementById('openSettings');
    let closing;

    function close() {
        if (closing) return closing;
        if (!dialog.open) return Promise.resolve();
        dialog.classList.add('settings-closing');
        const motion = dialog.getAnimations().find(animation => animation.animationName === 'settings-leave');
        closing = Promise.resolve(motion?.finished).catch(() => {}).then(() => {
            dialog.close();
            dialog.classList.remove('settings-closing');
            trigger.setAttribute('aria-expanded', 'false');
            closing = null;
        });
        return closing;
    }

    trigger.addEventListener('click', () => {
        if (dialog.open) return;
        dialog.showModal();
        dialog.querySelector('.settings-body').scrollTop = 0;
        trigger.setAttribute('aria-expanded', 'true');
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
