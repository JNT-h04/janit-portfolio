/** Asks NOVA, the guide drone, to start its tour of the home page. */
export const startNovaTour = () => dispatchEvent(new CustomEvent('nova:tour'))
