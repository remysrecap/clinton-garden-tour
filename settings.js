(() => {
    const dialog = document.getElementById('settings');
    const trigger = document.getElementById('openSettings');
    const report = open => {
        if (parent !== window) parent.postMessage({kind: 'model-settings-dialog', open}, '*');
    };
    trigger.addEventListener('click', () => {
        dialog.showModal();
        dialog.scrollTop = 0;
        report(true);
    });
    dialog.addEventListener('close', () => {
        report(false);
        trigger.focus({preventScroll: true});
    });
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
        if (backdropPress && event.target === dialog && outside(event)) dialog.close();
        backdropPress = false;
    });

    const frame = document.getElementById('modelFrame');
    if (frame) window.addEventListener('message', event => {
        if (event.source === frame.contentWindow && event.data?.kind === 'model-settings-dialog') {
            document.getElementById('return').hidden = event.data.open === true;
        }
    });
})();
