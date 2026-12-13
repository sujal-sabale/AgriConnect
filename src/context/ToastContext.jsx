import { createContext, useContext, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const showToast = (message, isError = false) => {
        const id = Date.now() + Math.random();
        setToasts((prev) => [...prev, { id, message, isError }]);
        setTimeout(() => {
            setToasts((prev) => prev.filter((toast) => toast.id !== id));
        }, 3000);
    };

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <div className="toast-container" id="toastContainer">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className={toast.isError ? 'toast-message error' : 'toast-message'}
                    >
                        {toast.message}
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    return useContext(ToastContext);
}