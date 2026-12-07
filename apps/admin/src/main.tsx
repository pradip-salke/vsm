import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './ui/App';
import { ImageCropHost } from './ui/crop/ImageCropper';
import './ui/styles.css';
import './ui/cms-forms.css';
import './ui/tour-guide.css';

createRoot(document.getElementById('root')!).render(<React.StrictMode><BrowserRouter><App /><ImageCropHost /></BrowserRouter></React.StrictMode>);
