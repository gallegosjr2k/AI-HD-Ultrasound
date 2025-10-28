/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { GoogleGenAI, Modality } from '@google/genai';
import { jsPDF } from 'jspdf';

// --- DOM Element References ---
const imageUpload = document.getElementById('image-upload') as HTMLInputElement;
const outputUploadInput = document.getElementById('output-upload') as HTMLInputElement;
const uploadButton = document.getElementById('upload-button') as HTMLLabelElement;
const uploadOutputButton = document.getElementById('upload-output-button') as HTMLLabelElement;
const newPatientButton = document.getElementById('new-patient-button') as HTMLButtonElement;
const captureImageButton = document.getElementById('capture-image-button') as HTMLButtonElement;
const patientNameInput = document.getElementById('patient-name') as HTMLInputElement;
const patientAgeInput = document.getElementById('patient-age') as HTMLInputElement;
const currentDateInput = document.getElementById('current-date') as HTMLInputElement;
const thumbnailSidebar = document.getElementById('thumbnail-sidebar') as HTMLElement;
const savedThumbnailSidebar = document.getElementById('saved-thumbnail-sidebar') as HTMLElement;
const originalImage = document.getElementById('original-image') as HTMLImageElement;
const resultImage = document.getElementById('result-image') as HTMLImageElement;
const originalBox = document.getElementById('original-box') as HTMLDivElement;
const resultBox = document.getElementById('result-box') as HTMLDivElement;
const filterButtons = document.querySelectorAll<HTMLButtonElement>('.filter-button');
const saveButton = document.getElementById('save-button') as HTMLButtonElement;
const printButton = document.getElementById('print-button') as HTMLButtonElement;
const shareButton = document.getElementById('share-button') as HTMLButtonElement;
const loader = document.getElementById('loader') as HTMLDivElement;
const installPwaButton = document.getElementById('install-pwa-button') as HTMLButtonElement;

// Print Modal
const printModal = document.getElementById('print-modal') as HTMLDivElement;
const closeModalButton = document.getElementById('close-modal-button') as HTMLButtonElement;
const printOption1Button = document.getElementById('print-option-1') as HTMLButtonElement;
const printOption2Button = document.getElementById('print-option-2') as HTMLButtonElement;
const printOption3Button = document.getElementById('print-option-3') as HTMLButtonElement;
const printOption4Button = document.getElementById('print-option-4') as HTMLButtonElement;
const printOption5Button = document.getElementById('print-option-5') as HTMLButtonElement;


// Settings Modal
const settingsButton = document.getElementById('settings-button') as HTMLButtonElement;
const settingsModal = document.getElementById('settings-modal') as HTMLDivElement;
const closeSettingsButton = document.getElementById('close-settings-button') as HTMLButtonElement;
const saveSettingsButton = document.getElementById('save-settings-button') as HTMLButtonElement;
const doctorNameInput = document.getElementById('doctor-name') as HTMLInputElement;
const doctorSubtitleInput = document.getElementById('doctor-subtitle') as HTMLInputElement;
const doctorExtraInput = document.getElementById('doctor-extra') as HTMLInputElement;
const footerAddressInput = document.getElementById('footer-address') as HTMLInputElement;
const footerPhoneInput = document.getElementById('footer-phone') as HTMLInputElement;
const logoUploader = document.getElementById('logo-uploader') as HTMLLabelElement;
const logoPreview = document.getElementById('logo-preview') as HTMLImageElement;
const logoUploadInput = document.getElementById('logo-upload') as HTMLInputElement;
const logoPlaceholder = document.getElementById('logo-placeholder') as HTMLDivElement;

// Report Modal
const reportModal = document.getElementById('report-modal') as HTMLDivElement;
const closeReportButton = document.getElementById('close-report-button') as HTMLButtonElement;
const reportContent = document.getElementById('report-content') as HTMLDivElement;
const copyReportButton = document.getElementById('copy-report-button') as HTMLButtonElement;
const createReportPdfButton = document.getElementById('create-report-pdf-button') as HTMLButtonElement;


// --- State Management ---
type UploadedImage = {
  id: number;
  base64: string;
  mimeType: string;
};
let uploadedImages: UploadedImage[] = [];
let savedImages: UploadedImage[] = [];
let activeImageId: number | null = null;
let imageCounter = 0;
let savedImageCounter = 0;
const MAX_IMAGES = 6;

// --- Gemini API Initialization ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Pre-defined Prompts for Filters ---
const prompts = {
  'improve': 'Aplica los siguientes filtros de mejora a esta imagen de ultrasonido 2D para aumentar su calidad: 1. Suaviza el grano. 2. Optimiza el contraste y la saturación. 3. Aumenta la nitidez general y la de los textos. Es crucial que no se altere el contenido de los textos ni la estructura anatómica original de la imagen. Devuelve únicamente la imagen con los filtros aplicados.',
  'expert-pro': "Quiero que te actúes como un médico radiólogo experto en interpretación de imágenes de ultrasonografía, analiza con detalle las imágenes de la linea de Salida (Output), quiero que me hagas un informe de diagnostico detallado y preciso de las imagenes del paciente. quiero que seas meticuloso en la observacion de las imagenes"
};

/**
 * Handles the user selecting one or more image files for the INPUT gallery.
 */
async function handleImageUpload(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const files = target.files;
  if (!files || files.length === 0) return;

  if ((uploadedImages.length + files.length) > MAX_IMAGES) {
    alert(`Solo puedes tener un máximo de ${MAX_IMAGES} imágenes en la galería de nativas.`);
    return;
  }
  
  setLoading(true);

  const imagePromises = Array.from(files).map(async (file) => {
    try {
      const { base64, mimeType } = await fileToBase64(file);
      const id = ++imageCounter;
      return { id, base64, mimeType };
    } catch (error) {
      console.error('Error reading file:', file.name, error);
      return null;
    }
  });

  const newImages = (await Promise.all(imagePromises)).filter(Boolean) as UploadedImage[];

  if (newImages.length > 0) {
    uploadedImages.push(...newImages);
    renderThumbnails();
    if (!activeImageId) {
        setActiveImage(uploadedImages[0].id);
    }
    filterButtons.forEach(button => button.disabled = false);
  } else {
    alert('No se pudo cargar ninguna de las imágenes seleccionadas.');
  }
  
  setLoading(false);
  target.value = '';
}

/**
 * Handles the user selecting one or more image files for the OUTPUT gallery.
 */
async function handleOutputImageUpload(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement;
    const files = target.files;
    if (!files || files.length === 0) return;

    if ((savedImages.length + files.length) > MAX_IMAGES) {
        alert(`Solo puedes tener un máximo de ${MAX_IMAGES} imágenes en la galería de salida.`);
        return;
    }
    
    setLoading(true);

    const imagePromises = Array.from(files).map(async (file) => {
        try {
            const { base64, mimeType } = await fileToBase64(file);
            const id = ++savedImageCounter;
            return { id, base64, mimeType };
        } catch (error) {
            console.error('Error reading file for output:', file.name, error);
            return null;
        }
    });

    const newImages = (await Promise.all(imagePromises)).filter(Boolean) as UploadedImage[];

    if (newImages.length > 0) {
        savedImages.push(...newImages);
        renderSavedThumbnails();
        updateActionButtonsState();
    } else {
        alert('No se pudo cargar ninguna de las imágenes seleccionadas.');
    }
    
    setLoading(false);
    target.value = '';
}

/**
 * Opens an external camera app to capture an image, mimicking native Android logic.
 * It attempts to open the Pro version, then the Free version, and finally falls back to the Play Store.
 */
function handleCaptureImage(): void {
    const isAndroid = /android/i.test(navigator.userAgent);
    if (!isAndroid) {
        alert('La captura de imagen solo es compatible con dispositivos Android con la aplicación de cámara USB instalada.');
        return;
    }

    const proApp = 'com.homesoft.usb.camera.pro';
    const freeApp = 'com.homesoft.usb.camera';

    const proIntent = `intent://#Intent;package=${proApp};end`;
    const freeIntent = `intent://#Intent;package=${freeApp};end`;
    const freeAppStoreUrl = `https://play.google.com/store/apps/details?id=${freeApp}`;

    const now = new Date().valueOf();

    // 1. Try to launch the Pro app
    window.location.href = proIntent;

    // 2. Set a timeout to try the Free app if the Pro app launch fails
    setTimeout(() => {
        // If the user has left the page, the browser tab becomes inactive, throttling the
        // timer. When they return, the elapsed time will be large. If they are still on
        // the page, it will be close to the timeout value. This check prevents the
        // fallback from firing incorrectly if the app just took a while to open.
        if (new Date().valueOf() - now < 2000) { // 1500ms timeout + 500ms buffer
            window.location.href = freeIntent;
            const innerNow = new Date().valueOf();

            // 3. Set a final timeout to go to the Play Store
            setTimeout(() => {
                if (new Date().valueOf() - innerNow < 2000) { // 1500ms timeout + 500ms buffer
                    window.location.href = freeAppStoreUrl;
                }
            }, 1500);
        }
    }, 1500);
}


/**
 * Renders the thumbnails in the left sidebar, filling with placeholders.
 */
function renderThumbnails(): void {
  thumbnailSidebar.innerHTML = '';
  uploadedImages.forEach(image => {
    const thumbItem = createThumbnailElement(image, 'native');
    thumbnailSidebar.appendChild(thumbItem);
  });
  const placeholderCount = MAX_IMAGES - uploadedImages.length;
  for (let i = 0; i < placeholderCount; i++) {
    const placeholder = document.createElement('div');
    placeholder.className = 'thumbnail-item thumbnail-item--placeholder';
    thumbnailSidebar.appendChild(placeholder);
  }
}

/**
 * Renders the thumbnails in the right sidebar, filling with placeholders.
 */
function renderSavedThumbnails(): void {
    savedThumbnailSidebar.innerHTML = '';
    savedImages.forEach(image => {
      const thumbItem = createThumbnailElement(image, 'saved');
      savedThumbnailSidebar.appendChild(thumbItem);
    });
    const placeholderCount = MAX_IMAGES - savedImages.length;
    for (let i = 0; i < placeholderCount; i++) {
      const placeholder = document.createElement('div');
      placeholder.className = 'thumbnail-item thumbnail-item--placeholder';
      savedThumbnailSidebar.appendChild(placeholder);
    }
}

/**
 * Creates a thumbnail DOM element.
 */
function createThumbnailElement(image: UploadedImage, type: 'native' | 'saved'): HTMLElement {
    const thumbItem = document.createElement('div');
    thumbItem.className = 'thumbnail-item';
    thumbItem.dataset.id = String(image.id);
    thumbItem.dataset.type = type;

    const img = document.createElement('img');
    img.src = `data:${image.mimeType};base64,${image.base64}`;
    img.alt = type === 'native' ? 'Imagen de ultrasonido en miniatura' : 'Imagen de ultrasonido procesada';
    
    thumbItem.appendChild(img);

    if (type === 'saved') {
        const deleteButton = document.createElement('button');
        deleteButton.className = 'delete-thumb-button';
        deleteButton.ariaLabel = 'Eliminar imagen procesada';
        deleteButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
        thumbItem.appendChild(deleteButton);
    }
    
    return thumbItem;
}

/**
 * Sets the active image for processing and updates the UI.
 */
function setActiveImage(id: number): void {
  const image = uploadedImages.find(img => img.id === id);
  if (!image) return;

  activeImageId = id;

  originalImage.src = `data:${image.mimeType};base64,${image.base64}`;
  originalBox.classList.add('has-image');

  // Clear active state from ALL thumbnails first
  document.querySelectorAll<HTMLElement>('.thumbnail-item.active').forEach(thumb => {
    thumb.classList.remove('active');
  });

  // Set active state on the clicked native thumbnail
  const activeThumb = thumbnailSidebar.querySelector<HTMLElement>(`.thumbnail-item[data-id='${id}']`);
  activeThumb?.classList.add('active');

  resultImage.src = '';
  resultBox.classList.remove('has-image');
}

/**
 * Handles the selection of a saved (OUTPUT) image.
 * Displays the saved image and its corresponding original image.
 */
function handleSelectSavedImage(id: number): void {
    const savedImageIndex = savedImages.findIndex(img => img.id === id);
    if (savedImageIndex === -1) return;

    const savedImg = savedImages[savedImageIndex];
    // The original image corresponds by index to the state of uploadedImages when 'improve' was clicked.
    const originalImg = uploadedImages[savedImageIndex];

    if (!originalImg) {
        console.warn(`No corresponding original image found for saved image index ${savedImageIndex}`);
        // As a fallback, just show the saved image
        resultImage.src = `data:${savedImg.mimeType};base64,${savedImg.base64}`;
        resultBox.classList.add('has-image');
        originalImage.src = '';
        originalBox.classList.remove('has-image');
        return;
    }

    // Update main image displays
    originalImage.src = `data:${originalImg.mimeType};base64,${originalImg.base64}`;
    originalBox.classList.add('has-image');
    resultImage.src = `data:${savedImg.mimeType};base64,${savedImg.base64}`;
    resultBox.classList.add('has-image');

    // Update active states on thumbnails
    document.querySelectorAll<HTMLElement>('.thumbnail-item.active').forEach(thumb => {
        thumb.classList.remove('active');
    });

    const savedThumb = savedThumbnailSidebar.querySelector<HTMLElement>(`.thumbnail-item[data-id='${id}']`);
    savedThumb?.classList.add('active');

    const originalThumb = thumbnailSidebar.querySelector<HTMLElement>(`.thumbnail-item[data-id='${originalImg.id}']`);
    originalThumb?.classList.add('active');
}


/**
 * Converts a File or Blob object to a base64 encoded string.
 */
function fileToBase64(file: File): Promise<{ base64: string, mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve({ base64, mimeType: file.type });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Handles clicks on the main action buttons ("Mejorar imágenes", "EXPERT PRO").
 * "Mejorar imágenes" now processes all INPUT images in a batch and sends them to the OUTPUT gallery.
 */
async function applyOnlineFilter(event: MouseEvent): Promise<void> {
  const target = event.currentTarget as HTMLButtonElement;
  const promptKey = target.dataset.prompt as keyof typeof prompts;

  // --- Batch processing for 'Mejorar Imágenes' button ---
  if (promptKey === 'improve') {
    if (uploadedImages.length === 0) {
      alert('Por favor, cargue al menos una imagen en la galería de INPUT para mejorar.');
      return;
    }

    setLoading(true);
    resultImage.src = '';
    resultBox.classList.remove('has-image');

    const prompt = prompts.improve;

    // Map each uploaded image to a processing promise
    const processingPromises = uploadedImages.map(image =>
      ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            { inlineData: { data: image.base64, mimeType: image.mimeType } },
            { text: prompt }
          ]
        },
        config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
      }).then(response => {
        const parts = response.candidates?.[0]?.content?.parts;
        const imagePartResponse = parts?.find(part => part.inlineData);
        if (imagePartResponse?.inlineData) {
          return {
            base64: imagePartResponse.inlineData.data,
            mimeType: imagePartResponse.inlineData.mimeType,
          };
        }
        console.warn('La API no devolvió una imagen para una de las entradas.', response);
        return null;
      }).catch(error => {
        console.error('Error al procesar una imagen en el lote:', error);
        return null;
      })
    );

    const results = await Promise.all(processingPromises);
    const successfulResults = results.filter(Boolean);

    if (successfulResults.length > 0) {
      // Replace the saved images gallery with the new results
      savedImageCounter = 0;
      savedImages = successfulResults.map(result => ({
        id: ++savedImageCounter,
        base64: result!.base64,
        mimeType: result!.mimeType,
      }));
      renderSavedThumbnails();
      updateActionButtonsState();
      alert(`${successfulResults.length} de ${uploadedImages.length} imágenes fueron mejoradas y añadidas a la galería de OUTPUT.`);
    } else {
      alert('No se pudo mejorar ninguna de las imágenes. Por favor, revise la consola para más detalles.');
    }

    setLoading(false);
    return; // End execution for the 'improve' button
  }

  // --- Logic for 'EXPERT PRO' button ---
  if (promptKey === 'expert-pro') {
    if (savedImages.length === 0) {
        alert('Por favor, genere o cargue al menos una imagen en la galería de OUTPUT.');
        return;
    }

    setLoading(true);
    const prompt = prompts['expert-pro'];
    
    // Prepare image parts
    const imageParts = savedImages.map(image => ({
        inlineData: {
            data: image.base64,
            mimeType: image.mimeType
        }
    }));
    
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
                parts: [
                    { text: prompt },
                    ...imageParts
                ]
            }
        });
        
        const reportText = response.text;

        if (reportText) {
            reportContent.textContent = reportText;
            reportModal.hidden = false;
        } else {
            alert('No se pudo generar el informe. La respuesta de la API estaba vacía.');
        }
    } catch (error) {
        console.error('Error al generar el informe experto:', error);
        alert(`Ocurrió un error al contactar la API. Detalles: ${(error as Error).message}`);
    } finally {
        setLoading(false);
    }
    return;
  }
}

/**
 * Saves the result image to the right-hand gallery.
 */
function handleSaveToGallery(): void {
    if (!resultImage.src || !resultBox.classList.contains('has-image')) return;
    if (savedImages.length >= MAX_IMAGES) {
        alert(`La galería de imágenes procesadas está llena (máximo ${MAX_IMAGES}).`);
        return;
    }

    const mimeType = resultImage.src.split(':')[1].split(';')[0];
    const base64 = resultImage.src.split(',')[1];
    const newSavedImage: UploadedImage = {
        id: ++savedImageCounter,
        base64,
        mimeType,
    };
    savedImages.push(newSavedImage);
    renderSavedThumbnails();
    updateActionButtonsState();
}

/**
 * Deletes an image from the saved gallery by its ID.
 */
function handleDeleteSavedImage(id: number): void {
    savedImages = savedImages.filter(img => img.id !== id);
    renderSavedThumbnails();
    updateActionButtonsState();
}


/**
 * Converts an image data URL to a PNG data URL using a canvas.
 * @param image The image object with base64 data and mimeType.
 * @returns A promise that resolves with the PNG data URL.
 */
function convertToPng(image: UploadedImage): Promise<string> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                return reject(new Error('Could not get canvas context.'));
            }
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = (err) => reject(new Error(`Failed to load image for conversion: ${err}`));
        img.src = `data:${image.mimeType};base64,${image.base64}`;
    });
}

/**
 * Converts a base64 string to a File object.
 * @param base64 The base64 encoded string of the image.
 * @param filename The desired filename for the resulting File object.
 * @param mimeType The MIME type of the image.
 * @returns A Promise that resolves to a File object.
 */
async function base64ToFile(base64: string, filename: string, mimeType: string): Promise<File> {
    const res = await fetch(`data:${mimeType};base64,${base64}`);
    const blob = await res.blob();
    return new File([blob], filename, { type: mimeType });
}


/**
 * Downloads all images from the saved gallery as individual PNG files.
 */
async function handleDownloadGallery(): Promise<void> {
  if (savedImages.length === 0) {
    alert('No hay imágenes en la galería de procesadas para guardar.');
    return;
  }

  setLoading(true);

  try {
    const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    const patientName = patientNameInput.value.trim();
    const baseFilename = patientName ? patientName.replace(/\s+/g, '_') : 'Ultrasonido';

    for (let i = 0; i < savedImages.length; i++) {
      const image = savedImages[i];
      const pngDataUrl = await convertToPng(image);
      
      const link = document.createElement('a');
      link.href = pngDataUrl;
      link.download = `${baseFilename}-${i + 1}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      if (i < savedImages.length - 1) {
        await sleep(300);
      }
    }
  } catch (error) {
    console.error('Error al descargar las imágenes como PNG:', error);
    alert(`Ocurrió un error al convertir o descargar las imágenes. Detalles: ${(error as Error).message}`);
  } finally {
    setLoading(false);
  }
}

/**
 * Shares all images from the saved gallery using the Web Share API.
 */
async function handleShare(): Promise<void> {
    if (savedImages.length === 0) {
        alert('No hay imágenes en la galería para compartir.');
        return;
    }

    if (!navigator.share) {
        alert('La función de compartir no es compatible con este navegador. Por favor, guarde las imágenes y compártalas manualmente.');
        return;
    }

    setLoading(true);

    try {
        const patientName = patientNameInput.value.trim();
        const baseFilename = patientName ? patientName.replace(/\s+/g, '_') : 'Ultrasonido';
        const shareTitle = patientName ? `Ultrasonido de ${patientName}` : 'Imágenes de Ultrasonido';
        
        const files = await Promise.all(savedImages.map(async (image, index) => {
            const pngDataUrl = await convertToPng(image);
            const pngBase64 = pngDataUrl.split(',')[1];
            const filename = `${baseFilename}-${index + 1}.png`;
            return await base64ToFile(pngBase64, filename, 'image/png');
        }));
        
        const shareData: ShareData = {
            title: shareTitle,
            text: `Aquí están las imágenes del ultrasonido.`,
            files: files,
        };

        if (navigator.canShare && navigator.canShare(shareData)) {
            await navigator.share(shareData);
        } else {
            throw new Error('El navegador no puede compartir estos archivos.');
        }

    } catch (error) {
        // Avoid alerting on "AbortError" which happens when the user cancels the share dialog.
        if ((error as Error).name !== 'AbortError') {
            console.error('Error al compartir:', error);
            alert(`Ocurrió un error al intentar compartir las imágenes. Detalles: ${(error as Error).message}`);
        }
    } finally {
        setLoading(false);
    }
}


/**
 * A reusable helper function to add a professional header and footer to a PDF document.
 * @param doc - The jsPDF instance.
 * @returns {Promise<number>} - The Y-coordinate where the main content (images) should start.
 */
async function addReportHeaderAndFooter(doc: jsPDF): Promise<number> {
    const patientName = patientNameInput.value.trim();
    const pageHeight = doc.internal.pageSize.getHeight();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 15;
    let currentY = margin;

    // --- Report Header (from settings) ---
    const headerData = JSON.parse(localStorage.getItem('reportHeader') || '{}');
    const logoBase64 = localStorage.getItem('reportLogo');
    
    let textStartX = margin;
    let headerHeight = 0;
    
    if (logoBase64) {
        const logoImg = new Image();
        logoImg.src = logoBase64;
        await new Promise(resolve => { if(logoImg.complete) { resolve(true) } else { logoImg.onload = resolve }});
        
        const logoMaxHeight = 20;
        const logoAspectRatio = logoImg.width / logoImg.height;
        let logoHeight = logoMaxHeight;
        let logoWidth = logoHeight * logoAspectRatio;
        if (logoWidth > 50) { // prevent logo from being too wide
            logoWidth = 50;
            logoHeight = logoWidth / logoAspectRatio;
        }

        
        doc.addImage(logoBase64, 'PNG', margin, currentY, logoWidth, logoHeight);
        textStartX = margin + logoWidth + 5;
        headerHeight = logoHeight;
    }
    
    let textY = currentY + (headerHeight > 0 ? headerHeight / 2 - 6 : 0);
    
    if (headerData.line1) {
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(headerData.line1, textStartX, textY);
        textY += 6;
    }
    if (headerData.line2) {
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(headerData.line2, textStartX, textY);
        textY += 5;
    }
    if (headerData.line3) {
        doc.setFontSize(10);
        doc.text(headerData.line3, textStartX, textY);
    }
    
    currentY += Math.max(headerHeight, 20);
    
    if (Object.values(headerData).some(v => v) || logoBase64) {
        doc.setLineWidth(0.2);
        doc.line(margin, currentY, pageWidth - margin, currentY);
        currentY += 8;
    }

    // --- Patient Info Header ---
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    const patientTitle = `Paciente: ${patientName || 'N/A'}`;
    doc.text(patientTitle, margin, currentY);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const dateText = `Fecha: ${currentDateInput.value}`;
    doc.text(dateText, pageWidth - margin, currentY, { align: 'right' });

    currentY += 10;
    
    // --- Footer --- (This part is static and will be added to every page)
    const footerData = JSON.parse(localStorage.getItem('reportFooter') || '{}');
    let footerY = pageHeight - 10;
    if (footerData.phone) {
        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text(footerData.phone, pageWidth / 2, footerY, { align: 'center' });
        footerY -= 5;
    }
    if (footerData.address) {
        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text(footerData.address, pageWidth / 2, footerY, { align: 'center' });
    }

    return currentY; // Return start Y for images
}

/**
 * Generic function to handle the creation of a PDF report.
 * @param requiredImages - Minimum number of images needed for the layout.
 * @param layoutName - A string for the filename.
 * @param drawImages - A callback function to draw the images in the specific layout.
 */
async function createPdfReport(
    requiredImages: number, 
    layoutName: string, 
    drawImages: (doc: jsPDF, startY: number) => Promise<void>
): Promise<void> {
    if (savedImages.length < requiredImages) {
        alert(`Se necesitan al menos ${requiredImages} imágenes para este formato de reporte.`);
        return;
    }
    
    setLoading(true);

    try {
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
        const imageStartY = await addReportHeaderAndFooter(doc);
        await drawImages(doc, imageStartY);
        
        const patientName = patientNameInput.value.trim();
        const baseFilename = patientName ? patientName.replace(/\s+/g, '_') : 'Ultrasonido';
        doc.save(`${baseFilename}_reporte_${layoutName}.pdf`);
        printModal.hidden = true;
    } catch (error) {
        console.error(`Error al generar el PDF (${layoutName}):`, error);
        alert(`Ocurrió un error al generar el PDF. Detalles: ${(error as Error).message}`);
    } finally {
        setLoading(false);
    }
}


/** Handles the "2X3" print layout. */
async function handlePrintOption1(): Promise<void> {
    await createPdfReport(1, "2x3", async (doc, startY) => {
        const { getWidth: pageWidth, getHeight: pageHeight } = doc.internal.pageSize;
        const margin = 15;
        const imagesToPrint = savedImages.slice(0, 6);
        const numCols = 2;
        const numRows = 3;
        const gutter = 5;
        
        const contentWidth = pageWidth() - (margin * 2);
        const availableHeight = pageHeight() - startY - margin - 15;

        const cellWidth = (contentWidth - gutter) / numCols;
        const cellHeight = (availableHeight - (gutter * (numRows - 1))) / numRows;

        for (let i = 0; i < imagesToPrint.length; i++) {
            const image = imagesToPrint[i];
            const row = Math.floor(i / numCols);
            const col = i % numCols;
            const x = margin + (col * (cellWidth + gutter));
            const y = startY + (row * (cellHeight + gutter));
            const pngDataUrl = await convertToPng(image);
            const img = new Image();
            img.src = pngDataUrl;
            await new Promise(resolve => img.onload = resolve);
            const imgAspectRatio = img.width / img.height;
            const cellAspectRatio = cellWidth / cellHeight;
            let imgWidth: number, imgHeight: number;
            if (imgAspectRatio > cellAspectRatio) {
                imgWidth = cellWidth;
                imgHeight = cellWidth / imgAspectRatio;
            } else {
                imgHeight = cellHeight;
                imgWidth = cellHeight * imgAspectRatio;
            }
            const imgX = x + (cellWidth - imgWidth) / 2;
            const imgY = y + (cellHeight - imgHeight) / 2;
            doc.addImage(pngDataUrl, 'PNG', imgX, imgY, imgWidth, imgHeight);
        }
    });
}

/** Handles the "1 + (2x2)" print layout. */
async function handlePrintOption2(): Promise<void> {
    await createPdfReport(1, "1+4", async (doc, startY) => {
        const { getWidth: pageWidth, getHeight: pageHeight } = doc.internal.pageSize;
        const margin = 15;
        const imagesToPrint = savedImages.slice(0, 5);
        const contentWidth = pageWidth() - (margin * 2);
        let currentY = startY;

        // Big Image
        const bigImage = imagesToPrint[0];
        const bigImagePng = await convertToPng(bigImage);
        const img = new Image();
        img.src = bigImagePng;
        await new Promise(resolve => img.onload = resolve);
        const bigImgAspectRatio = img.width / img.height;
        const availableHeightForBig = (pageHeight() - currentY - margin - 15) / 2.2;
        let bigImgHeight = availableHeightForBig;
        let bigImgWidth = bigImgHeight * bigImgAspectRatio;
        if (bigImgWidth > contentWidth) {
            bigImgWidth = contentWidth;
            bigImgHeight = contentWidth / bigImgAspectRatio;
        }
        const bigImgX = margin + (contentWidth - bigImgWidth) / 2;
        doc.addImage(bigImagePng, 'PNG', bigImgX, currentY, bigImgWidth, bigImgHeight);
        currentY += bigImgHeight + 5;

        // Small Image Grid (2x2)
        if (imagesToPrint.length > 1) {
            const smallImages = imagesToPrint.slice(1, 5);
            const numCols = 2, numRows = 2, gutter = 5;
            const availableHeight = pageHeight() - currentY - margin - 15;
            const cellWidth = (contentWidth - gutter) / numCols;
            const cellHeight = (availableHeight - gutter) / numRows;
            for (let i = 0; i < smallImages.length; i++) {
                const image = smallImages[i];
                const row = Math.floor(i / numCols);
                const col = i % numCols;
                const x = margin + (col * (cellWidth + gutter));
                const y = currentY + (row * (cellHeight + gutter));
                // ... (image placement logic similar to option 1) ...
                 const pngDataUrl = await convertToPng(image);
                 const smallImg = new Image();
                 smallImg.src = pngDataUrl;
                 await new Promise(resolve => smallImg.onload = resolve);
                 const imgAspectRatio = smallImg.width / smallImg.height;
                 const cellAspectRatio = cellWidth / cellHeight;
                 let imgWidth: number, imgHeight: number;
                 if (imgAspectRatio > cellAspectRatio) {
                     imgWidth = cellWidth;
                     imgHeight = cellWidth / imgAspectRatio;
                 } else {
                     imgHeight = cellHeight;
                     imgWidth = cellHeight * imgAspectRatio;
                 }
                 const imgX = x + (cellWidth - imgWidth) / 2;
                 const imgY = y + (cellHeight - imgHeight) / 2;
                 doc.addImage(pngDataUrl, 'PNG', imgX, imgY, imgWidth, imgHeight);
            }
        }
    });
}

/** Handles the "2x2" print layout. */
async function handlePrintOption3(): Promise<void> {
     await createPdfReport(4, "2x2", async (doc, startY) => {
        const { getWidth: pageWidth, getHeight: pageHeight } = doc.internal.pageSize;
        const margin = 15;
        const imagesToPrint = savedImages.slice(0, 4);
        const numCols = 2;
        const numRows = 2;
        const gutter = 5;
        
        const contentWidth = pageWidth() - (margin * 2);
        const availableHeight = pageHeight() - startY - margin - 15;

        const cellWidth = (contentWidth - gutter) / numCols;
        const cellHeight = (availableHeight - (gutter * (numRows - 1))) / numRows;

        for (let i = 0; i < imagesToPrint.length; i++) {
            const image = imagesToPrint[i];
            const row = Math.floor(i / numCols);
            const col = i % numCols;
            const x = margin + (col * (cellWidth + gutter));
            const y = startY + (row * (cellHeight + gutter));
            const pngDataUrl = await convertToPng(image);
            const img = new Image();
            img.src = pngDataUrl;
            await new Promise(resolve => img.onload = resolve);
            const imgAspectRatio = img.width / img.height;
            const cellAspectRatio = cellWidth / cellHeight;
            let imgWidth: number, imgHeight: number;
            if (imgAspectRatio > cellAspectRatio) {
                imgWidth = cellWidth;
                imgHeight = cellWidth / imgAspectRatio;
            } else {
                imgHeight = cellHeight;
                imgWidth = cellHeight * imgAspectRatio;
            }
            const imgX = x + (cellWidth - imgWidth) / 2;
            const imgY = y + (cellHeight - imgHeight) / 2;
            doc.addImage(pngDataUrl, 'PNG', imgX, imgY, imgWidth, imgHeight);
        }
    });
}

/** Handles the "1+1+1" print layout. */
async function handlePrintOption4(): Promise<void> {
    await createPdfReport(3, "1+1+1", async (doc, startY) => {
        const { getWidth: pageWidth, getHeight: pageHeight } = doc.internal.pageSize;
        const margin = 15;
        const imagesToPrint = savedImages.slice(0, 3);
        const numRows = 3;
        const gutter = 5;
        
        const contentWidth = pageWidth() - (margin * 2);
        const availableHeight = pageHeight() - startY - margin - 15;
        const cellHeight = (availableHeight - (gutter * (numRows - 1))) / numRows;

        for (let i = 0; i < imagesToPrint.length; i++) {
            const image = imagesToPrint[i];
            const y = startY + (i * (cellHeight + gutter));
            const pngDataUrl = await convertToPng(image);
            const img = new Image();
            img.src = pngDataUrl;
            await new Promise(resolve => img.onload = resolve);
            const imgAspectRatio = img.width / img.height;
            let imgHeight = cellHeight;
            let imgWidth = imgHeight * imgAspectRatio;
            if (imgWidth > contentWidth) {
                imgWidth = contentWidth;
                imgHeight = imgWidth / imgAspectRatio;
            }
            const imgX = margin + (contentWidth - imgWidth) / 2;
            const imgY = y + (cellHeight - imgHeight) / 2;
            doc.addImage(pngDataUrl, 'PNG', imgX, imgY, imgWidth, imgHeight);
        }
    });
}

/** Handles the "1+1" print layout. */
async function handlePrintOption5(): Promise<void> {
    await createPdfReport(2, "1+1", async (doc, startY) => {
        const { getWidth: pageWidth, getHeight: pageHeight } = doc.internal.pageSize;
        const margin = 15;
        const imagesToPrint = savedImages.slice(0, 2);
        const numRows = 2;
        const gutter = 5;
        
        const contentWidth = pageWidth() - (margin * 2);
        const availableHeight = pageHeight() - startY - margin - 15;
        const cellHeight = (availableHeight - gutter) / numRows;

        for (let i = 0; i < imagesToPrint.length; i++) {
            const image = imagesToPrint[i];
            const y = startY + (i * (cellHeight + gutter));
            const pngDataUrl = await convertToPng(image);
            const img = new Image();
            img.src = pngDataUrl;
            await new Promise(resolve => img.onload = resolve);
            const imgAspectRatio = img.width / img.height;
            let imgHeight = cellHeight;
            let imgWidth = imgHeight * imgAspectRatio;
            if (imgWidth > contentWidth) {
                imgWidth = contentWidth;
                imgHeight = imgWidth / imgAspectRatio;
            }
            const imgX = margin + (contentWidth - imgWidth) / 2;
            const imgY = y + (cellHeight - imgHeight) / 2;
            doc.addImage(pngDataUrl, 'PNG', imgX, imgY, imgWidth, imgHeight);
        }
    });
}

/**
 * Creates a complete one-page PDF report with diagnosis text and images.
 * This function now supports multi-page PDFs to prevent content from being cut off.
 */
async function handleCreateReportPdf(): Promise<void> {
    const reportText = reportContent.textContent;
    if (!reportText || savedImages.length === 0) {
        alert('Se necesita un informe de texto y al menos una imagen para crear el PDF.');
        return;
    }

    setLoading(true);

    try {
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
        const margin = 15;
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const footerMargin = 25; // Safe space for footer and bottom margin
        const pageBreakThreshold = pageHeight - footerMargin;

        // Start with the first page
        let currentY = await addReportHeaderAndFooter(doc);

        // Add Report Title
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('Informe de Diagnóstico', margin, currentY);
        currentY += 10;

        // Add Report Text with page breaks
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        const textLines = doc.splitTextToSize(reportText, pageWidth - (margin * 2));
        const lineHeight = doc.getLineHeight() / doc.internal.scaleFactor; // Get line height in mm

        for (const line of textLines) {
            // Check if the next line will exceed the page break threshold
            if (currentY + lineHeight > pageBreakThreshold) {
                doc.addPage();
                // Add header/footer to the new page and reset Y position
                currentY = await addReportHeaderAndFooter(doc);
            }
            doc.text(line, margin, currentY);
            currentY += lineHeight;
        }

        currentY += 10; // Padding before images

        // Add Images in a 2x3 grid with page breaks
        const imagesToPrint = savedImages.slice(0, 6);
        if (imagesToPrint.length > 0) {
            const numCols = 2;
            const contentWidth = pageWidth - (margin * 2);
            const gutter = 5;
            const cellWidth = (contentWidth - gutter) / numCols;
            // Base cellHeight on a reasonable aspect ratio, e.g., 4:3
            const cellHeight = cellWidth * 0.75; 

            for (let i = 0; i < imagesToPrint.length; i++) {
                // Check if we need to start a new row. This is the key check.
                if (i % numCols === 0) {
                    // Check if the entire row fits, if not, create a new page
                    if (currentY + cellHeight > pageBreakThreshold) {
                        doc.addPage();
                        currentY = await addReportHeaderAndFooter(doc);
                    }
                }
                
                const col = i % numCols;
                
                const x = margin + (col * (cellWidth + gutter));
                const y = currentY; // Y position is the top of the current row

                // Image drawing logic
                const image = imagesToPrint[i];
                const pngDataUrl = await convertToPng(image);
                const img = new Image();
                img.src = pngDataUrl;
                await new Promise(resolve => { if(img.complete) resolve(true); else img.onload = resolve; });

                const imgAspectRatio = img.width / img.height;
                const cellAspectRatio = cellWidth / cellHeight;
                let imgWidth: number, imgHeight: number;

                if (imgAspectRatio > cellAspectRatio) {
                    imgWidth = cellWidth;
                    imgHeight = cellWidth / imgAspectRatio;
                } else {
                    imgHeight = cellHeight;
                    imgWidth = cellHeight * imgAspectRatio;
                }

                const imgX = x + (cellWidth - imgWidth) / 2;
                const imgY = y + (cellHeight - imgHeight) / 2;
                doc.addImage(pngDataUrl, 'PNG', imgX, imgY, imgWidth, imgHeight);

                // If we just drew the last image in a row, or it's the very last image, advance currentY
                if ((i + 1) % numCols === 0 || i === imagesToPrint.length - 1) {
                    currentY += cellHeight + gutter;
                }
            }
        }
        
        const patientName = patientNameInput.value.trim();
        const baseFilename = patientName ? patientName.replace(/\s+/g, '_') : 'Ultrasonido';
        doc.save(`${baseFilename}_informe_diagnostico.pdf`);
        reportModal.hidden = true;

    } catch (error) {
        console.error('Error al generar el PDF del informe:', error);
        alert(`Ocurrió un error al generar el PDF. Detalles: ${(error as Error).message}`);
    } finally {
        setLoading(false);
    }
}


/**
 * Updates the disabled state of the action buttons based on gallery content.
 */
function updateActionButtonsState(): void {
    const hasSavedImages = savedImages.length > 0;
    saveButton.disabled = !hasSavedImages;
    printButton.disabled = !hasSavedImages;
    shareButton.disabled = !hasSavedImages;

    const hasInputImages = uploadedImages.length > 0;
    const expertProButton = document.querySelector<HTMLButtonElement>('.filter-button[data-prompt="expert-pro"]');
    if (expertProButton) {
        expertProButton.disabled = !hasSavedImages || !hasInputImages;
    }
}


/**
 * Toggles the loading state of the UI.
 */
function setLoading(isLoading: boolean): void {
  loader.hidden = !isLoading;

  // Handle real buttons
  const realButtons = [newPatientButton, captureImageButton, ...Array.from(filterButtons)];
  realButtons.forEach(button => {
    // Special handling for expert-pro button state is in updateActionButtonsState
    if (button.dataset.prompt === 'expert-pro') return;
    button.disabled = isLoading || (button.classList.contains('filter-button') && uploadedImages.length === 0);
  });

  // Handle labels styled as buttons
  uploadButton.classList.toggle('disabled', isLoading);
  uploadOutputButton.classList.toggle('disabled', isLoading);
  
  // Handle other elements
  if (isLoading) {
    saveButton.disabled = true;
    printButton.disabled = true;
    shareButton.disabled = true;
    const expertProButton = document.querySelector<HTMLButtonElement>('.filter-button[data-prompt="expert-pro"]');
    if (expertProButton) {
        expertProButton.disabled = true;
    }
  } else {
    updateActionButtonsState();
  }
  
  imageUpload.disabled = isLoading;
  outputUploadInput.disabled = isLoading;
  patientNameInput.disabled = isLoading;
  patientAgeInput.disabled = isLoading;
  currentDateInput.disabled = isLoading;
}

/**
 * Resets the application to its initial state.
 */
function resetApp(): void {
    uploadedImages = [];
    savedImages = [];
    activeImageId = null;
    renderThumbnails();
    renderSavedThumbnails();
    originalImage.src = '';
    resultImage.src = '';
    originalBox.classList.remove('has-image');
    resultBox.classList.remove('has-image');
    filterButtons.forEach(button => button.disabled = true);
    updateActionButtonsState();
    imageUpload.value = '';
    outputUploadInput.value = '';
    patientNameInput.value = '';
    patientAgeInput.value = '';
    
    const today = new Date();
    const day = String(today.getDate()).padStart(2, '0');
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const year = today.getFullYear();
    currentDateInput.value = `${day}/${month}/${year}`;
}

/**
 * Loads report settings from LocalStorage into the settings modal inputs.
 */
function loadSettings(): void {
    const headerData = JSON.parse(localStorage.getItem('reportHeader') || '{}');
    doctorNameInput.value = headerData.line1 || '';
    doctorSubtitleInput.value = headerData.line2 || '';
    doctorExtraInput.value = headerData.line3 || '';

    const footerData = JSON.parse(localStorage.getItem('reportFooter') || '{}');
    footerAddressInput.value = footerData.address || '';
    footerPhoneInput.value = footerData.phone || '';
    
    const logoBase64 = localStorage.getItem('reportLogo');
    if (logoBase64) {
        logoPreview.src = logoBase64;
    } else {
        logoPreview.src = '';
    }
}

/**
 * Saves report settings from the settings modal inputs to LocalStorage.
 */
function saveSettings(): void {
    const headerData = {
        line1: doctorNameInput.value.trim(),
        line2: doctorSubtitleInput.value.trim(),
        line3: doctorExtraInput.value.trim(),
    };
    localStorage.setItem('reportHeader', JSON.stringify(headerData));

    const footerData = {
        address: footerAddressInput.value.trim(),
        phone: footerPhoneInput.value.trim(),
    };
    localStorage.setItem('reportFooter', JSON.stringify(footerData));

    const logoBase64 = logoPreview.src.startsWith('data:image') ? logoPreview.src : '';
    if (logoBase64) {
        localStorage.setItem('reportLogo', logoBase64);
    } else {
        localStorage.removeItem('reportLogo');
    }

    settingsModal.hidden = true;
}

/**
 * Copies the generated report text to the clipboard.
 */
function handleCopyReport(): void {
    if (!reportContent.textContent) return;
    navigator.clipboard.writeText(reportContent.textContent)
        .then(() => {
            const originalText = copyReportButton.textContent;
            copyReportButton.textContent = '¡Copiado!';
            copyReportButton.disabled = true;
            setTimeout(() => {
                copyReportButton.textContent = originalText;
                copyReportButton.disabled = false;
            }, 2000);
        })
        .catch(err => {
            console.error('Error al copiar el texto: ', err);
            alert('No se pudo copiar el texto al portapapeles.');
        });
}


// --- PWA Installation Logic ---
let deferredPrompt: any;

window.addEventListener('beforeinstallprompt', (e) => {
  // Prevent the mini-infobar from appearing on mobile
  e.preventDefault();
  // Stash the event so it can be triggered later.
  deferredPrompt = e;
  // Update UI to notify the user they can install the PWA
  if (installPwaButton) {
    installPwaButton.classList.remove('hidden');
  }
  console.log('`beforeinstallprompt` event was fired.');
});

installPwaButton?.addEventListener('click', async () => {
  // Hide the app provided install promotion
  installPwaButton.classList.add('hidden');
  // Show the install prompt
  deferredPrompt.prompt();
  // Wait for the user to respond to the prompt
  const { outcome } = await deferredPrompt.userChoice;
  console.log(`User response to the install prompt: ${outcome}`);
  // We've used the prompt, and can't use it again, discard it
  deferredPrompt = null;
});

window.addEventListener('appinstalled', () => {
  // Hide the app-provided install promotion
  if (installPwaButton) {
    installPwaButton.classList.add('hidden');
  }
  // Clear the deferredPrompt so it can be garbage collected
  deferredPrompt = null;
  // Optionally, send analytics event to indicate successful install
  console.log('PWA was installed');
});


// --- Event Listeners ---
uploadOutputButton.addEventListener('click', () => {
    // The label's default action will open the file dialog.
    // We just need to perform the scroll.
    document.getElementById('output-actions')?.scrollIntoView({ behavior: 'smooth' });
});
newPatientButton.addEventListener('click', resetApp);
captureImageButton.addEventListener('click', handleCaptureImage);
imageUpload.addEventListener('change', handleImageUpload);
outputUploadInput.addEventListener('change', handleOutputImageUpload);
resultBox.addEventListener('click', handleSaveToGallery);
saveButton.addEventListener('click', handleDownloadGallery);
shareButton.addEventListener('click', handleShare);

thumbnailSidebar.addEventListener('click', (event: MouseEvent) => {
  const target = event.target as HTMLElement;
  const thumbItem = target.closest<HTMLElement>('.thumbnail-item');
  if (thumbItem?.dataset.id) {
    setActiveImage(Number(thumbItem.dataset.id));
  }
});

savedThumbnailSidebar.addEventListener('click', (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    const thumbItem = target.closest<HTMLElement>('.thumbnail-item');
    if (!thumbItem?.dataset.id) return;

    const id = Number(thumbItem.dataset.id);

    const deleteButton = target.closest<HTMLButtonElement>('.delete-thumb-button');
    if (deleteButton) {
        handleDeleteSavedImage(id);
    } else {
        handleSelectSavedImage(id);
    }
});


filterButtons.forEach(button => {
  button.addEventListener('click', applyOnlineFilter);
});

// Print Modal Listeners
printButton.addEventListener('click', () => {
    if (!printButton.disabled) {
        printModal.hidden = false;
    }
});

closeModalButton.addEventListener('click', () => {
    printModal.hidden = true;
});

printModal.addEventListener('click', (event) => {
    if (event.target === printModal) {
        printModal.hidden = true;
    }
});

printOption1Button.addEventListener('click', handlePrintOption1);
printOption2Button.addEventListener('click', handlePrintOption2);
printOption3Button.addEventListener('click', handlePrintOption3);
printOption4Button.addEventListener('click', handlePrintOption4);
printOption5Button.addEventListener('click', handlePrintOption5);


// Settings Modal Listeners
settingsButton.addEventListener('click', () => {
    loadSettings();
    settingsModal.hidden = false;
});

closeSettingsButton.addEventListener('click', () => {
    settingsModal.hidden = true;
});

settingsModal.addEventListener('click', (event) => {
    if (event.target === settingsModal) {
        settingsModal.hidden = true;
    }
});

saveSettingsButton.addEventListener('click', saveSettings);

// Report Modal Listeners
copyReportButton.addEventListener('click', handleCopyReport);
createReportPdfButton.addEventListener('click', handleCreateReportPdf);

closeReportButton.addEventListener('click', () => {
    reportModal.hidden = true;
});

reportModal.addEventListener('click', (event) => {
    if (event.target === reportModal) {
        reportModal.hidden = true;
    }
});

logoUploadInput.addEventListener('change', async (event: Event) => {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) return;

    try {
        const reader = new FileReader();
        reader.onload = () => {
            logoPreview.src = reader.result as string;
        };
        reader.readAsDataURL(file);
    } catch (error) {
        console.error('Error al cargar el logo:', error);
        alert('No se pudo cargar la imagen del logo.');
    }
});


// Initial state
resetApp();