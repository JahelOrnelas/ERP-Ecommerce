import { useNavigationContext } from '../context/NavigationContext';

export const useNavigate = () => {
    const navigation = useNavigationContext();

    const navigateToScreen = (screenId, screenTitle = null, props = {}) => {
        navigation.navegarAPantallaPorId(screenId, props);

        if (screenTitle) {
            navigation.addActionToHistory({
                type: 'screen_change',
                description: `Cambió a pantalla: ${screenTitle}`,
                screen: screenTitle
            });
        }
    };

    const navigateToOption = (optionId, defaultScreenId = null, props = {}) => {
        const option = navigation.options.find(opt => opt.id === optionId);
        if (option) {
            navigation.cambiarOpcion(option);
        }
    };

    const navigateToHistoryItem = (historyIndex) => {
        navigation.navegarAPantalla(historyIndex);
    };

    return {
        navigateToScreen,
        navigateToOption,
        navigateToHistoryItem,
        currentOption: navigation.opcionActiva?.id || null,
        currentScreen: navigation.getCurrentScreen(),
        getCurrentHistory: navigation.obtenerPilaActual,
        getNavigationState: () => ({
            currentOption: navigation.opcionActiva?.id || null,
            currentScreen: navigation.getCurrentScreen(),
            history: navigation.obtenerPilaActual(),
            hasHistory: navigation.obtenerPilaActual().length > 1
        })
    };
};

export default useNavigate;