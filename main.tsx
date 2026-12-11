import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary
    returnLabel="إعادة المحاولة"
    title="حدث خطأ غير متوقع في التطبيق"
    description="نعتذر عن هذا التوقف المؤقت. اضغط إعادة المحاولة أو حدّث الصفحة للعودة للعب."
  >
    <App />
  </ErrorBoundary>,
);
