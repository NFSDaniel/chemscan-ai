export const triggerHaptic = () => {
    if ('vibrate' in navigator) {
        navigator.vibrate(50);
    }
};
