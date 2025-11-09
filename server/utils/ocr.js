const Tesseract = require('tesseract.js');
const sharp = require('sharp');
const { PDFParse } = require('pdf-parse');
const pdf2pic = require('pdf2pic');
const fs = require('fs');
const path = require('path');
const os = require('os');
const OCRSpaceService = require('./ocrSpaceService');

const extractBillData = async (fileBuffer, mimeType, fileName = '') => {
  try {
    let extractedText = '';
    let processedBuffer = fileBuffer;
    let ocrEngine = 'tesseract';
    let confidence = 0;

    console.log(`Processing file: ${fileName}, Type: ${mimeType}, Size: ${fileBuffer.length} bytes`);

    // Handle PDF files
    if (mimeType === 'application/pdf') {
      console.log('Processing PDF file...');
      
      try {
        // Try OCR.space first for PDFs
        const ocrSpaceService = new OCRSpaceService();
        const ocrSpaceResult = await ocrSpaceService.processPDFWithOCRSpace(fileBuffer, fileName);
        
        if (ocrSpaceResult.success && ocrSpaceResult.text.length > 50) {
          extractedText = ocrSpaceResult.text;
          ocrEngine = ocrSpaceResult.ocrEngine || 'ocrspace';
          confidence = ocrSpaceResult.confidence;
          console.log('OCR.space PDF processing successful');
        } else {
          console.log('OCR.space failed, falling back to PDF text extraction...');
          extractedText = await extractTextFromPDF(fileBuffer);
          ocrEngine = 'tesseract';
        }
      } catch (error) {
        console.log('OCR.space error, using PDF text extraction:', error.message);
        extractedText = await extractTextFromPDF(fileBuffer);
        ocrEngine = 'tesseract';
      }
    } else if (mimeType.startsWith('image/')) {
      console.log('Processing image file...');
      
      try {
        // Try OCR.space first for images
        const ocrSpaceService = new OCRSpaceService();
        const ocrSpaceResult = await ocrSpaceService.processImageWithOCRSpace(fileBuffer, fileName);
        
        if (ocrSpaceResult.success && ocrSpaceResult.text.length > 20) {
          extractedText = ocrSpaceResult.text;
          ocrEngine = ocrSpaceResult.ocrEngine || 'ocrspace';
          confidence = ocrSpaceResult.confidence;
          console.log('OCR.space image processing successful');
        } else {
          console.log('OCR.space failed, falling back to Tesseract...');
          processedBuffer = await preprocessImage(fileBuffer);
          extractedText = await performOCR(processedBuffer);
          ocrEngine = 'tesseract';
        }
      } catch (error) {
        console.log('OCR.space error, using Tesseract:', error.message);
        processedBuffer = await preprocessImage(fileBuffer);
        extractedText = await performOCR(processedBuffer);
        ocrEngine = 'tesseract';
      }
    } else {
      throw new Error('Unsupported file type. Please upload an image (JPEG, PNG) or PDF file.');
    }

    // Validate that we have extracted text
    if (!extractedText || extractedText.trim().length === 0) {
      console.log('No text extracted from file');
      return {
        companyName: 'Unknown Company',
        totalAmount: 0,
        date: new Date().toISOString().split('T')[0],
        category: 'other',
        status: 'pending',
        rawText: '',
        cleanedText: '',
        fileType: mimeType,
        fileName: fileName,
        ocrEngine: ocrEngine,
        confidence: 0,
        extractionConfidence: 0,
        error: 'No text could be extracted from the uploaded file. Please ensure the image is clear and contains readable text.'
      };
    }

    // Preprocess extracted text for better accuracy
    const cleanedText = preprocessExtractedText(extractedText || '');
    
    console.log('Raw extracted text length:', (extractedText || '').length);
    console.log('Cleaned text length:', cleanedText.length);
    console.log('OCR Engine used:', ocrEngine);
    console.log('Confidence:', confidence);
    console.log('Sample cleaned text:', cleanedText.substring(0, 200));
    
    // Extract structured data using enhanced regex patterns
    const extractedData = {
      companyName: extractCompanyName(cleanedText),
      totalAmount: extractAmount(cleanedText),
      date: extractDate(cleanedText),
      category: categorizeBill(cleanedText),
      status: 'pending',
      rawText: extractedText || '',
      cleanedText: cleanedText,
      fileType: mimeType,
      fileName: fileName,
      ocrEngine: ocrEngine,
      confidence: confidence
    };

    // Validate and improve extracted data
    const validatedData = validateExtractedData(extractedData, cleanedText);
    
    console.log('Extracted data:', validatedData);

    return validatedData;
  } catch (error) {
    console.error('OCR processing error:', error);
    throw new Error('Failed to process file with OCR');
  }
};

// Preprocess extracted text for better accuracy
const preprocessExtractedText = (text) => {
  if (!text) return '';
  
  return text
    // Fix common OCR mistakes with context awareness
    .replace(/(\d)[|](\d)/g, '$11$2')  // Fix pipe characters in numbers
    .replace(/(\d)[O](\d)/g, '$10$2')  // Fix O mistaken for 0 in numbers
    .replace(/(\d)[Il](\d)/g, '$11$2')  // Fix I/l mistaken for 1 in numbers
    .replace(/(\d)[S](\d)/g, '$15$2')  // Fix S mistaken for 5 in numbers
    .replace(/(\d)[B](\d)/g, '$18$2')  // Fix B mistaken for 8 in numbers
    .replace(/(\d)[G](\d)/g, '$16$2')  // Fix G mistaken for 6 in numbers
    .replace(/(\d)[T](\d)/g, '$17$2')  // Fix T mistaken for 7 in numbers
    .replace(/(\d)[Z](\d)/g, '$12$2')  // Fix Z mistaken for 2 in numbers
    .replace(/(\d)[A](\d)/g, '$14$2')  // Fix A mistaken for 4 in numbers
    .replace(/(\d)[g](\d)/g, '$19$2')  // Fix g mistaken for 9 in numbers
    .replace(/(\d)[o](\d)/g, '$10$2')  // Fix o mistaken for 0 in numbers
    
    // Fix currency symbol mistakes
    .replace(/[R][s]?/g, 'Rs')  // Fix Rs currency symbol
    .replace(/[₹]/g, '₹')  // Ensure proper rupee symbol
    .replace(/[I][N][R]/g, 'INR')  // Fix INR currency code
    
    // Fix common word mistakes
    .replace(/\b[Tt]otal\b/g, 'Total')  // Capitalize Total
    .replace(/\b[Aa]mount\b/g, 'Amount')  // Capitalize Amount
    .replace(/\b[Dd]ate\b/g, 'Date')  // Capitalize Date
    .replace(/\b[Ii]nvoice\b/g, 'Invoice')  // Capitalize Invoice
    .replace(/\b[Bb]ill\b/g, 'Bill')  // Capitalize Bill
    .replace(/\b[Gg]rand\b/g, 'Grand')  // Capitalize Grand
    .replace(/\b[Nn]et\b/g, 'Net')  // Capitalize Net
    .replace(/\b[Ff]inal\b/g, 'Final')  // Capitalize Final
    .replace(/\b[Dd]ue\b/g, 'Due')  // Capitalize Due
    .replace(/\b[Pp]ayable\b/g, 'Payable')  // Capitalize Payable
    .replace(/\b[Bb]alance\b/g, 'Balance')  // Capitalize Balance
    .replace(/\b[Oo]utstanding\b/g, 'Outstanding')  // Capitalize Outstanding
    
    // Fix company name common mistakes
    .replace(/\b[Ll]imited\b/g, 'Limited')  // Capitalize Limited
    .replace(/\b[Pp]rivate\b/g, 'Private')  // Capitalize Private
    .replace(/\b[Cc]ompany\b/g, 'Company')  // Capitalize Company
    .replace(/\b[Cc]orporation\b/g, 'Corporation')  // Capitalize Corporation
    .replace(/\b[Ee]nterprises\b/g, 'Enterprises')  // Capitalize Enterprises
    .replace(/\b[Ss]ervices\b/g, 'Services')  // Capitalize Services
    .replace(/\b[Ss]olutions\b/g, 'Solutions')  // Capitalize Solutions
    .replace(/\b[Tt]echnologies\b/g, 'Technologies')  // Capitalize Technologies
    .replace(/\b[Ss]ystems\b/g, 'Systems')  // Capitalize Systems
    .replace(/\b[Ii]ndustries\b/g, 'Industries')  // Capitalize Industries
    .replace(/\b[Gg]roup\b/g, 'Group')  // Capitalize Group
    .replace(/\b[Hh]oldings\b/g, 'Holdings')  // Capitalize Holdings
    .replace(/\b[Ii]nternational\b/g, 'International')  // Capitalize International
    .replace(/\b[Gg]lobal\b/g, 'Global')  // Capitalize Global
    .replace(/\b[Ii]ndia\b/g, 'India')  // Capitalize India
    .replace(/\b[Ii]ndian\b/g, 'Indian')  // Capitalize Indian
    
    // Fix date format issues
    .replace(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/g, '$1/$2/$3')  // Normalize date separators
    .replace(/(\d{1,2})\s+(\d{1,2})\s+(\d{2,4})/g, '$1/$2/$3')  // Fix spaced dates
    
    // Fix amount format issues
    .replace(/(\d+)[,\.](\d{3})/g, '$1,$2')  // Fix thousand separators
    .replace(/(\d+)\.(\d{2})/g, '$1.$2')  // Fix decimal places
    .replace(/[₹Rs]\s*(\d+)/g, '₹$1')  // Fix currency symbol spacing
    
    // Normalize whitespace and line breaks
    .replace(/\s+/g, ' ')  // Multiple spaces to single space
    .replace(/\n+/g, '\n')  // Multiple newlines to single newline
    .replace(/\t+/g, ' ')  // Tabs to spaces
    .replace(/^\s+|\s+$/gm, '')  // Trim lines
    
    // Remove excessive punctuation
    .replace(/[!]{2,}/g, '!')  // Multiple exclamation marks
    .replace(/[?]{2,}/g, '?')  // Multiple question marks
    .replace(/[.]{3,}/g, '...')  // Multiple periods to ellipsis
    
    // Fix common OCR spacing issues
    .replace(/([a-zA-Z])([A-Z])/g, '$1 $2')  // Add space between camelCase
    .replace(/([a-z])([0-9])/g, '$1 $2')  // Add space between letter and number
    .replace(/([0-9])([a-zA-Z])/g, '$1 $2')  // Add space between number and letter
    
    // Clean up the final text
    .trim();
};

// Extract text from PDF using pdf-parse
const extractTextFromPDF = async (pdfBuffer) => {
  try {
    const data = await new PDFParse(pdfBuffer);
    return data.text;
  } catch (error) {
    console.error('PDF text extraction error:', error);
    return '';
  }
};

// Convert PDF pages to images for OCR
const convertPDFToImages = async (pdfBuffer) => {
  try {
    // Check if GraphicsMagick/ImageMagick is available
    const { exec } = require('child_process');
    const util = require('util');
    const execAsync = util.promisify(exec);
    
    try {
      await execAsync('gm version');
    } catch (error) {
      console.log('GraphicsMagick not available, skipping PDF to image conversion');
      return [];
    }
    
    const tempDir = os.tmpdir();
    const tempPdfPath = path.join(tempDir, `temp_${Date.now()}.pdf`);
    const tempImageDir = path.join(tempDir, `images_${Date.now()}`);
    
    // Write PDF buffer to temporary file
    fs.writeFileSync(tempPdfPath, pdfBuffer);
    
    // Create temp directory for images
    if (!fs.existsSync(tempImageDir)) {
      fs.mkdirSync(tempImageDir);
    }
    
    const convert = pdf2pic.fromPath(tempPdfPath, {
      density: 400,           // Higher DPI for better quality
      saveFilename: "page",
      savePath: tempImageDir,
      format: "png",
      width: 3000,
      height: 3000,
      quality: 100
    });
    
    const results = await convert.bulk(-1); // Convert all pages
    
    const imageBuffers = [];
    for (const result of results) {
      if (result.path) {
        const imageBuffer = fs.readFileSync(result.path);
        imageBuffers.push(imageBuffer);
        // Clean up temp file
        fs.unlinkSync(result.path);
      }
    }
    
    // Clean up temp files
    fs.unlinkSync(tempPdfPath);
    fs.rmdirSync(tempImageDir);
    
    return imageBuffers;
  } catch (error) {
    console.error('PDF to image conversion error:', error);
    return [];
  }
};

// Preprocess image for better OCR accuracy
const preprocessImage = async (imageBuffer) => {
  try {
    return await sharp(imageBuffer)
      .resize(3000, 3000, { fit: 'inside', withoutEnlargement: false }) // Allow enlargement for better quality
      .sharpen({ sigma: 1.0, m1: 0.5, m2: 3.0, x1: 2.0, y2: 10.0 }) // Enhanced sharpening
      .normalize()
      .grayscale() // Convert to grayscale for better OCR
      .modulate({ brightness: 1.1, contrast: 1.2 }) // Enhance contrast
      .threshold(140) // Better threshold for text
      .png({ quality: 100 })
      .toBuffer();
  } catch (error) {
    console.error('Image preprocessing error:', error);
    return imageBuffer;
  }
};

// Perform OCR on image buffer
const performOCR = async (imageBuffer) => {
  try {
    const { data: { text } } = await Tesseract.recognize(imageBuffer, 'eng', {
      logger: m => console.log(m),
      tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz₹.,/-:()[]{}@#$%&*+=<>?|~` ',
      tessedit_pageseg_mode: '1', // Automatic page segmentation with OSD
      tessedit_ocr_engine_mode: '1', // Neural nets LSTM engine only
      preserve_interword_spaces: '1',
      tessedit_create_hocr: '0',
      tessedit_create_tsv: '0',
      tessedit_create_pdf: '0'
    });
    return text;
  } catch (error) {
    console.error('OCR recognition error:', error);
    return '';
  }
};

const extractCompanyName = (text) => {
  // Enhanced patterns for company names with much better accuracy
  const patterns = [
    // High priority: Invoice/Bill headers with specific keywords
    /(?:Invoice\s+from|Bill\s+from|From|Vendor|Company|Merchant|Supplier|Provider|Issued\s+by|Generated\s+by)[\s:]*([A-Z][A-Za-z\s&.,'-]{3,60})/i,
    
    // Company names with business suffixes - comprehensive list
    /([A-Z][A-Za-z\s&.,'-]+(?:Ltd\.?|Limited|Pvt\.?|Private|Corp\.?|Corporation|Company|Co\.?|Inc\.?|LLC|Enterprises|Traders|Store|Shop|Mart|Mall|Plaza|Complex|Services|Solutions|Technologies|Systems|Industries|Group|Holdings|International|Global|India|Indian|Bharat|Desh))/i,
    
    // Utility and government companies
    /([A-Z][A-Za-z\s&.,'-]+(?:Electricity|Power|Water|Gas|Telecom|Internet|Bank|Insurance|Hospital|Clinic|Pharmacy|Medical|Health|Education|School|College|University|Government|Municipal|Corporation|Board|Authority|Department|Commission|Ministry))/i,
    
    // Service providers and retail
    /([A-Z][A-Za-z\s&.,'-]+(?:Restaurant|Hotel|Cafe|Bar|Club|Gym|Salon|Spa|Beauty|Wellness|Fitness|Sports|Travel|Tourism|Transport|Taxi|Bus|Auto|Cab|Delivery|Logistics|Courier|Electronics|Mobile|Computer|Fashion|Clothing|Footwear|Jewelry|Furniture|Home|Kitchen|Food|Grocery|Vegetables|Fruits|Meat|Dairy|Bakery|Sweet|Confectionery|Supermarket))/i,
    
    // Financial and professional services
    /([A-Z][A-Za-z\s&.,'-]+(?:Finance|Investment|Credit|Loan|Money|Exchange|Capital|Securities|Mutual|Fund|Asset|Wealth|Management|Consulting|Advisory|Legal|Accounting|Audit|Tax|Real\s+Estate|Property|Construction|Engineering|Architecture))/i,
    
    // GST/Tax registration patterns - more specific
    /([A-Z][A-Za-z\s&.,'-]{3,50})(?:\s+GST|Tax|Registration|Number|No\.|PAN|TAN|License|Permit)/i,
    
    // Address-based patterns
    /([A-Z][A-Za-z\s&.,'-]+)(?:\s+Address|Location|Office|Branch|Headquarters|Center|Centre|Building|Tower|Complex)/i,
    
    // First few lines patterns (often company name) - more restrictive
    /^([A-Z][A-Za-z\s&.,'-]{4,50})(?:\s|$)/m,
    
    // Line patterns with common business keywords
    /([A-Z][A-Za-z\s&.,'-]+)(?:\s+(?:Pvt|Private|Ltd|Limited|Company|Corp|Corporation))/i
  ];

  // Enhanced filtering for false positives
  const excludePatterns = [
    /^(Total|Amount|Date|Invoice|Bill|Number|No|Page|Page\s+\d+|Due|Payable|Balance|Sum|Grand|Net|Final|Tax|GST|PAN|TAN|Address|Phone|Mobile|Email|Website|www|http|\.com|\.in|\.org|Thank|you|for|visiting|shopping|Unlimited|Data|Plan|Cost|Payment|Status|Success|Consumer|Previous|Reading|Current|Units|Consumed|Energy|Charges|Fixed|Item|Description|Qty|Rate|Sub|Service|Rice|Wheat|Flour|Cooking|Oil|Milk|Bread|Quantity|Price|Discount|Offer|Sale|Clearance|Seasonal|Festival|Holiday|Special|Premium|Standard|Basic|Deluxe|Luxury|Economy|Budget|Expensive|Cheap|Free|Paid|Cash|Card|Online|Offline|Digital|Physical|Virtual|Real|Actual|Original|Copy|Duplicate|Original|Genuine|Authentic|Verified|Certified|Approved|Licensed|Registered|Authorized|Official|Unofficial|Public|Private|Personal|Business|Commercial|Industrial|Residential|Corporate|Individual|Group|Team|Department|Division|Section|Unit|Branch|Office|Headquarters|Main|Primary|Secondary|Tertiary|First|Second|Third|Last|Final|Initial|Beginning|End|Start|Stop|Continue|Pause|Resume|Complete|Finish|Done|Pending|Processing|Approved|Rejected|Accepted|Declined|Confirmed|Cancelled|Active|Inactive|Available|Unavailable|Open|Closed|Full|Empty|New|Old|Used|Fresh|Stale|Hot|Cold|Warm|Cool|Big|Small|Large|Medium|High|Low|Fast|Slow|Quick|Easy|Hard|Simple|Complex|Basic|Advanced|Beginner|Expert|Professional|Amateur|Skilled|Unskilled|Trained|Untrained|Qualified|Unqualified|Experienced|Inexperienced|Senior|Junior|Major|Minor|Important|Unimportant|Essential|Optional|Required|Mandatory|Voluntary|Compulsory|Necessary|Unnecessary|Useful|Useless|Helpful|Harmful|Safe|Dangerous|Secure|Insecure|Protected|Unprotected|Covered|Uncovered|Hidden|Visible|Public|Secret|Confidential|Open|Closed|Locked|Unlocked|Free|Paid|Expensive|Cheap|Affordable|Luxury|Budget|Premium|Standard|Basic|Advanced|Simple|Complex|Easy|Difficult|Hard|Soft|Strong|Weak|Heavy|Light|Thick|Thin|Wide|Narrow|Long|Short|Tall|Short|Deep|Shallow|High|Low|Far|Near|Close|Distant|Inside|Outside|Internal|External|Local|Global|National|International|Regional|Urban|Rural|City|Town|Village|State|Country|World|Universe|Planet|Earth|Sky|Ground|Floor|Ceiling|Wall|Door|Window|Room|House|Building|Office|Shop|Store|Market|Mall|Plaza|Complex|Tower|Bridge|Road|Street|Avenue|Lane|Path|Way|Route|Direction|North|South|East|West|Up|Down|Left|Right|Forward|Backward|Ahead|Behind|Above|Below|Over|Under|Top|Bottom|Front|Back|Side|Middle|Center|Centre|Edge|Corner|End|Beginning|Start|Finish|Complete|Partial|Full|Empty|Half|Quarter|Third|Double|Triple|Single|Multiple|Many|Few|Some|All|None|Nothing|Something|Everything|Anything|Someone|Anyone|Everyone|Nobody|Somebody|Anybody|Everybody|Somewhere|Anywhere|Everywhere|Nowhere|Sometime|Anytime|Always|Never|Sometimes|Often|Rarely|Usually|Normally|Typically|Generally|Specifically|Particularly|Especially|Mainly|Mostly|Partly|Completely|Totally|Entirely|Fully|Partially|Most|Least|More|Less|Much|Little|Enough|Too|Very|Quite|Rather|Pretty|Fairly|Somewhat|Slightly|Hardly|Barely|Almost|Nearly|About|Around|Approximately|Exactly|Precisely|Accurately|Correctly|Properly|Appropriately|Suitably|Adequately|Sufficiently|Insufficiently|Enough|Too\s+much|Too\s+little|Just|Only|Merely|Simply|Easily|Hardly|Scarcely|Rarely|Seldom|Occasionally|Frequently|Regularly|Constantly|Continuously|Permanently|Temporarily|Briefly|Quickly|Slowly|Rapidly|Gradually|Suddenly|Immediately|Instantly|Soon|Later|Earlier|Before|After|During|While|Since|Until|Till|From|To|Into|Out\s+of|Onto|Off|Up|Down|Over|Under|Through|Across|Around|About|Against|Toward|Towards|Away|From|Near|Far|Close|Distant|Inside|Outside|Within|Without|Beyond|Above|Below|Beside|Next\s+to|Between|Among|Amid|During|Throughout|Via|By|Through|With|Without|Against|For|From|Of|To|In|On|At|By|For|From|In|Of|On|To|With|About|Above|Across|After|Against|Along|Among|Around|As|At|Before|Behind|Below|Beneath|Beside|Between|Beyond|But|By|Concerning|Considering|Despite|Down|During|Except|For|From|In|Inside|Into|Like|Near|Of|Off|On|Onto|Out|Outside|Over|Past|Regarding|Round|Since|Through|Throughout|Till|To|Toward|Towards|Under|Underneath|Until|Up|Upon|With|Within|Without)$/i,
    /^\d+$/, // Just numbers
    /^[₹Rs\d\s.,-]+$/, // Just currency/numbers
    /^\d+[\/\-]\d+[\/\-]\d+$/, // Dates
    /^\d+[\/\-]\d+$/, // Partial dates
    /^\d+\.\d+$/, // Decimal numbers
    /^\d+,\d+$/, // Comma-separated numbers
    /^₹\d+/, // Currency amounts
    /^\d+\s*(?:kg|L|ml|g|pieces?|pcs?|units?|items?)$/i, // Quantities
    /^(?:Mr|Mrs|Ms|Dr|Prof|Sir|Madam|Dear|Respected|Honorable)$/i, // Titles
    /^(?:To|From|Subject|Re|Regarding|About|Concerning)$/i, // Email headers
    /^(?:Invoice|Bill|Receipt|Payment|Transaction|Order|Purchase|Sale|Return|Refund|Credit|Debit)$/i, // Document types
    /^(?:GST|PAN|TAN|Aadhaar|License|Permit|Certificate|Document|Paper|Form|Application|Request|Complaint|Feedback|Review|Rating|Comment|Message|Note|Memo|Letter|Email|Phone|Mobile|Address|Location|City|State|Country|Pin|Code|Number|ID|Reference|Serial|Batch|Lot|Model|Brand|Make|Type|Category|Class|Grade|Level|Status|Condition|Quality|Quantity|Price|Cost|Amount|Total|Subtotal|Tax|Discount|Offer|Deal|Sale|Clearance|Seasonal|Festival|Holiday|Special|Premium|Standard|Basic|Deluxe|Luxury|Economy|Budget|Expensive|Cheap|Free|Paid|Cash|Card|Online|Offline|Digital|Physical|Virtual|Real|Actual|Original|Copy|Duplicate|Genuine|Authentic|Verified|Certified|Approved|Licensed|Registered|Authorized|Official|Unofficial|Public|Private|Personal|Business|Commercial|Industrial|Residential|Corporate|Individual|Group|Team|Department|Division|Section|Unit|Branch|Office|Headquarters|Main|Primary|Secondary|Tertiary|First|Second|Third|Last|Final|Initial|Beginning|End|Start|Stop|Continue|Pause|Resume|Complete|Finish|Done|Pending|Processing|Approved|Rejected|Accepted|Declined|Confirmed|Cancelled|Active|Inactive|Available|Unavailable|Open|Closed|Full|Empty|New|Old|Used|Fresh|Stale|Hot|Cold|Warm|Cool|Big|Small|Large|Medium|High|Low|Fast|Slow|Quick|Easy|Hard|Simple|Complex|Basic|Advanced|Beginner|Expert|Professional|Amateur|Skilled|Unskilled|Trained|Untrained|Qualified|Unqualified|Experienced|Inexperienced|Senior|Junior|Major|Minor|Important|Unimportant|Essential|Optional|Required|Mandatory|Voluntary|Compulsory|Necessary|Unnecessary|Useful|Useless|Helpful|Harmful|Safe|Dangerous|Secure|Insecure|Protected|Unprotected|Covered|Uncovered|Hidden|Visible|Public|Secret|Confidential|Open|Closed|Locked|Unlocked|Free|Paid|Expensive|Cheap|Affordable|Luxury|Budget|Premium|Standard|Basic|Advanced|Simple|Complex|Easy|Difficult|Hard|Soft|Strong|Weak|Heavy|Light|Thick|Thin|Wide|Narrow|Long|Short|Tall|Short|Deep|Shallow|High|Low|Far|Near|Close|Distant|Inside|Outside|Internal|External|Local|Global|National|International|Regional|Urban|Rural|City|Town|Village|State|Country|World|Universe|Planet|Earth|Sky|Ground|Floor|Ceiling|Wall|Door|Window|Room|House|Building|Office|Shop|Store|Market|Mall|Plaza|Complex|Tower|Bridge|Road|Street|Avenue|Lane|Path|Way|Route|Direction|North|South|East|West|Up|Down|Left|Right|Forward|Backward|Ahead|Behind|Above|Below|Over|Under|Top|Bottom|Front|Back|Side|Middle|Center|Centre|Edge|Corner|End|Beginning|Start|Finish|Complete|Partial|Full|Empty|Half|Quarter|Third|Double|Triple|Single|Multiple|Many|Few|Some|All|None|Nothing|Something|Everything|Anything|Someone|Anyone|Everyone|Nobody|Somebody|Anybody|Everybody|Somewhere|Anywhere|Everywhere|Nowhere|Sometime|Anytime|Always|Never|Sometimes|Often|Rarely|Usually|Normally|Typically|Generally|Specifically|Particularly|Especially|Mainly|Mostly|Partly|Completely|Totally|Entirely|Fully|Partially|Most|Least|More|Less|Much|Little|Enough|Too|Very|Quite|Rather|Pretty|Fairly|Somewhat|Slightly|Hardly|Barely|Almost|Nearly|About|Around|Approximately|Exactly|Precisely|Accurately|Correctly|Properly|Appropriately|Suitably|Adequately|Sufficiently|Insufficiently|Enough|Too\s+much|Too\s+little|Just|Only|Merely|Simply|Easily|Hardly|Scarcely|Rarely|Seldom|Occasionally|Frequently|Regularly|Constantly|Continuously|Permanently|Temporarily|Briefly|Quickly|Slowly|Rapidly|Gradually|Suddenly|Immediately|Instantly|Soon|Later|Earlier|Before|After|During|While|Since|Until|Till|From|To|Into|Out\s+of|Onto|Off|Up|Down|Over|Under|Through|Across|Around|About|Against|Toward|Towards|Away|From|Near|Far|Close|Distant|Inside|Outside|Within|Without|Beyond|Above|Below|Beside|Next\s+to|Between|Among|Amid|During|Throughout|Via|By|Through|With|Without|Against|For|From|Of|To|In|On|At|By|For|From|In|Of|On|To|With|About|Above|Across|After|Against|Along|Among|Around|As|At|Before|Behind|Below|Beneath|Beside|Between|Beyond|But|By|Concerning|Considering|Despite|Down|During|Except|For|From|In|Inside|Into|Like|Near|Of|Off|On|Onto|Out|Outside|Over|Past|Regarding|Round|Since|Through|Throughout|Till|To|Toward|Towards|Under|Underneath|Until|Up|Upon|With|Within|Without)$/i
  ];

  // Score-based selection for better accuracy
  let bestMatch = null;
  let bestScore = 0;

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const companyName = match[1].trim();
      
      // Skip if matches exclude patterns
      if (excludePatterns.some(excludePattern => excludePattern.test(companyName))) {
        continue;
      }
      
      // Validate basic criteria
      if (companyName.length < 3 || companyName.length > 80) {
        continue;
      }
      
      // Calculate score based on various factors
      let score = 0;
      
      // Length score (prefer medium-length names)
      if (companyName.length >= 5 && companyName.length <= 50) {
        score += 10;
      }
      
      // Business suffix score
      if (/Ltd|Limited|Pvt|Private|Corp|Corporation|Company|Co|Inc|LLC|Enterprises|Traders|Store|Shop|Mart|Mall|Plaza|Complex|Services|Solutions|Technologies|Systems|Industries|Group|Holdings|International|Global|India|Indian|Bharat|Desh/i.test(companyName)) {
        score += 20;
      }
      
      // Capital letter score
      if (/^[A-Z]/.test(companyName)) {
        score += 5;
      }
      
      // No numbers at start
      if (!/^\d/.test(companyName)) {
        score += 5;
      }
      
      // Pattern priority score
      if (pattern.source.includes('Invoice') || pattern.source.includes('Bill') || pattern.source.includes('From')) {
        score += 15;
      }
      
      // GST/Tax pattern score
      if (pattern.source.includes('GST') || pattern.source.includes('Tax') || pattern.source.includes('Registration')) {
        score += 10;
      }
      
      if (score > bestScore) {
        bestScore = score;
        bestMatch = companyName;
      }
    }
  }

  return bestMatch || 'Unknown Company';
};

const extractAmount = (text) => {
  // Enhanced patterns for Indian currency amounts with much better accuracy
  const patterns = [
    // Highest priority: Total amount patterns with specific keywords
    /(?:Total\s+Amount|Grand\s+Total|Net\s+Amount|Final\s+Amount|Amount\s+Due|Balance\s+Due|Bill\s+Amount|Invoice\s+Amount|Payable\s+Amount|Outstanding\s+Amount|Amount\s+Payable|Total\s+Payable|Final\s+Total|Net\s+Total|Gross\s+Total)[\s:]*[₹Rs]?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/gi,
    
    // Payment-related patterns with high priority
    /(?:Payable|To\s+Pay|Amount\s+Payable|Payment\s+Due|Due\s+Amount|Outstanding|Balance|Amount\s+to\s+Pay|Total\s+to\s+Pay|Final\s+to\s+Pay)[\s:]*[₹Rs]?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/gi,
    
    // Indian bill specific patterns with currency symbols
    /(?:Total|Amount|Sum|Bill\s+Total|Invoice\s+Total|Final\s+Amount|Net\s+Amount)[\s:]*[₹Rs]\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/gi,
    
    // Amount with INR and currency symbols
    /[₹Rs]\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(?:INR|₹|Rs|Rupees?|Only|Total|Amount|Payable|Due)/gi,
    
    // Amount with "only" suffix and currency
    /(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(?:only|total|amount|payable|due|rupees?|inr|₹|rs)\s*(?:only)?/gi,
    
    // GST and tax inclusive patterns
    /(?:GST\s+Inclusive|Tax\s+Inclusive|Inclusive\s+of\s+Tax|Inclusive\s+of\s+GST)[\s:]*[₹Rs]?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/gi,
    
    // Subtotal patterns
    /(?:Sub\s*Total|Subtotal)[\s:]*[₹Rs]?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/gi,
    
    // Currency symbols with amounts (fallback)
    /[₹Rs]\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/g,
    
    // Amount with INR (fallback)
    /(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(?:INR|₹|Rs|Rupees?)/gi,
    
    // Simple numeric patterns - last resort
    /(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/g
  ];

  let maxAmount = 0;
  let bestMatch = null;
  let priorityMatch = null;
  let priorityScore = 0;

  for (let i = 0; i < patterns.length; i++) {
    const pattern = patterns[i];
    const matches = [...text.matchAll(pattern)];
    
    for (const match of matches) {
      const amountStr = match[1] || match[0];
      const amount = parseFloat(amountStr.replace(/,/g, ''));
      
      // Validate amount range (reasonable bill amounts)
      if (amount > 0 && amount < 10000000) {
        const isPriorityAmount = /total|grand|net|final|due|payable|outstanding|balance|amount|bill|invoice/i.test(match[0]);
        const isHighPriority = /total\s+amount|grand\s+total|net\s+amount|final\s+amount|amount\s+due|balance\s+due|bill\s+amount|invoice\s+amount|payable\s+amount|outstanding\s+amount/i.test(match[0]);
        
        let score = 0;
        
        // Pattern priority scoring
        if (isHighPriority) {
          score += 100; // Highest priority
        } else if (isPriorityAmount) {
          score += 50; // High priority
        } else if (i < 5) {
          score += 25; // Medium priority
        } else {
          score += 10; // Low priority
        }
        
        // Amount size scoring (prefer reasonable amounts)
        if (amount >= 10 && amount <= 100000) {
          score += 20;
        } else if (amount >= 100000 && amount <= 1000000) {
          score += 15;
        } else if (amount >= 1 && amount < 10) {
          score += 5;
        }
        
        // Currency symbol presence
        if (/[₹Rs]/.test(match[0])) {
          score += 10;
        }
        
        // Context scoring
        if (/only|total|amount|payable|due|rupees?|inr/i.test(match[0])) {
          score += 15;
        }
        
        if (isPriorityAmount && score > priorityScore) {
          priorityMatch = amount;
          priorityScore = score;
        }
        
        if (amount > maxAmount && score > 20) {
          maxAmount = amount;
          bestMatch = amount;
        }
      }
    }
  }

  // Return priority match if found with high confidence, otherwise return highest amount
  return priorityMatch || bestMatch || 0;
};

const extractDate = (text) => {
  // Enhanced date patterns with better accuracy
  const patterns = [
    // Invoice/Bill date patterns - more comprehensive
    /(?:Invoice\s+Date|Bill\s+Date|Date|Issued\s+On|Generated\s+On|Created\s+On|Date\s+of\s+Issue|Date\s+of\s+Invoice)[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
    
    // Due date patterns
    /(?:Due\s+Date|Payment\s+Due|Due\s+On|Pay\s+By|Last\s+Date)[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
    
    // Month name patterns - more comprehensive
    /(?:Invoice\s+Date|Bill\s+Date|Date|Issued\s+On)[\s:]*(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4})/i,
    
    // Full month name patterns
    /(?:Invoice\s+Date|Bill\s+Date|Date)[\s:]*(\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)[a-z]*\s+\d{4})/i,
    
    // General date patterns
    /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/g,
    /(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4})/gi,
    /(\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)[a-z]*\s+\d{4})/gi,
    
    // DD-MM-YYYY format (common in India)
    /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/g,
    
    // DD/MM/YY format
    /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2})/g
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const dateStr = match[1].trim();
      
      // Try to parse the date
      try {
        let parsedDate;
        
        if (dateStr.includes('Jan') || dateStr.includes('Feb') || dateStr.includes('Mar') || 
            dateStr.includes('Apr') || dateStr.includes('May') || dateStr.includes('Jun') ||
            dateStr.includes('Jul') || dateStr.includes('Aug') || dateStr.includes('Sep') ||
            dateStr.includes('Oct') || dateStr.includes('Nov') || dateStr.includes('Dec') ||
            dateStr.includes('January') || dateStr.includes('February') || dateStr.includes('March') ||
            dateStr.includes('April') || dateStr.includes('May') || dateStr.includes('June') ||
            dateStr.includes('July') || dateStr.includes('August') || dateStr.includes('September') ||
            dateStr.includes('October') || dateStr.includes('November') || dateStr.includes('December')) {
          // Month name format
          parsedDate = new Date(dateStr);
        } else {
          // Numeric format - try different separators
          const parts = dateStr.split(/[\/\-]/);
          if (parts.length === 3) {
            const [day, month, year] = parts;
            const fullYear = year.length === 2 ? (parseInt(year) > 50 ? 1900 + parseInt(year) : 2000 + parseInt(year)) : parseInt(year);
            parsedDate = new Date(fullYear, parseInt(month) - 1, parseInt(day));
          }
        }
        
        if (parsedDate && !isNaN(parsedDate.getTime())) {
          // Validate date is reasonable (not too far in past or future)
          const now = new Date();
          const fiveYearsAgo = new Date(now.getFullYear() - 5, now.getMonth(), now.getDate());
          const oneYearFromNow = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
          
          if (parsedDate >= fiveYearsAgo && parsedDate <= oneYearFromNow) {
            return parsedDate.toISOString().split('T')[0];
          }
        }
      } catch (error) {
        console.error('Date parsing error:', error);
      }
    }
  }

  return new Date().toISOString().split('T')[0];
};

const categorizeBill = (text) => {
  const textLower = text.toLowerCase();
  
  // Enhanced category keywords with better accuracy
  const categories = {
    utilities: ['electricity', 'power', 'water', 'gas', 'utility', 'bill', 'meter', 'consumption', 'units', 'kwh', 'electric', 'power distribution', 'electricity board', 'discom', 'power company', 'energy', 'tariff', 'connection', 'supply'],
    groceries: ['grocery', 'food', 'supermarket', 'mart', 'store', 'provisions', 'vegetables', 'fruits', 'dairy', 'bakery', 'meat', 'fish', 'chicken', 'rice', 'wheat', 'flour', 'oil', 'spices', 'pulses', 'grains'],
    transportation: ['fuel', 'petrol', 'diesel', 'taxi', 'uber', 'ola', 'transport', 'bus', 'train', 'metro', 'parking', 'toll', 'auto', 'cab', 'ride', 'fare', 'ticket', 'booking', 'travel', 'journey'],
    healthcare: ['hospital', 'clinic', 'medical', 'pharmacy', 'doctor', 'health', 'medicine', 'prescription', 'lab', 'diagnostic', 'treatment', 'surgery', 'consultation', 'therapy', 'vaccination', 'checkup', 'scan', 'test', 'x-ray'],
    entertainment: ['movie', 'cinema', 'restaurant', 'hotel', 'entertainment', 'theater', 'show', 'concert', 'sports', 'gym', 'club', 'bar', 'cafe', 'food', 'dining', 'party', 'event', 'ticket', 'booking'],
    telecommunications: ['mobile', 'phone', 'internet', 'broadband', 'telecom', 'data', 'sms', 'calling', 'recharge', 'postpaid', 'prepaid', 'sim', 'network', 'airtel', 'jio', 'vi', 'bsnl', 'vodafone'],
    banking: ['bank', 'atm', 'transaction', 'transfer', 'deposit', 'withdrawal', 'credit', 'debit', 'loan', 'emi', 'account', 'balance', 'statement', 'cheque', 'card', 'payment', 'finance'],
    insurance: ['insurance', 'premium', 'policy', 'claim', 'coverage', 'life insurance', 'health insurance', 'vehicle insurance', 'motor insurance', 'term insurance', 'ulip', 'endowment'],
    education: ['school', 'college', 'university', 'tuition', 'fees', 'education', 'course', 'training', 'books', 'stationery', 'uniform', 'exam', 'admission', 'library', 'hostel'],
    retail: ['electronics', 'mobile', 'computer', 'laptop', 'phone', 'appliance', 'furniture', 'clothing', 'fashion', 'footwear', 'jewelry', 'watch', 'accessories', 'gadgets', 'device'],
    other: []
  };

  // Count keyword matches for each category with weighted scoring
  let bestCategory = 'other';
  let maxScore = 0;

  for (const [category, keywords] of Object.entries(categories)) {
    if (category === 'other') continue;
    
    let score = 0;
    keywords.forEach(keyword => {
      if (textLower.includes(keyword)) {
        // Weight keywords based on specificity
        if (keyword.length > 8) score += 3; // Longer, more specific keywords
        else if (keyword.length > 5) score += 2; // Medium keywords
        else score += 1; // Short keywords
      }
    });
    
    if (score > maxScore) {
      maxScore = score;
      bestCategory = category;
    }
  }

  // If no strong match, try to infer from amount patterns
  if (maxScore === 0) {
    const amount = extractAmount(text);
    if (amount > 0) {
      if (amount < 100) bestCategory = 'groceries';
      else if (amount < 1000) bestCategory = 'utilities';
      else if (amount < 5000) bestCategory = 'retail';
      else bestCategory = 'other';
    }
  }

  return bestCategory;
};

// Validate and improve extracted data for better accuracy
const validateExtractedData = (data, text) => {
  const validated = { ...data };
  
  // Validate company name
  if (validated.companyName === 'Unknown Company' || !validated.companyName) {
    // Try alternative extraction methods
    const alternativeCompany = extractCompanyNameAlternative(text);
    if (alternativeCompany && alternativeCompany !== 'Unknown Company') {
      validated.companyName = alternativeCompany;
    }
  }
  
  // Validate amount
  if (validated.totalAmount === 0 || validated.totalAmount < 1) {
    // Try alternative amount extraction
    const alternativeAmount = extractAmountAlternative(text);
    if (alternativeAmount > 0) {
      validated.totalAmount = alternativeAmount;
    }
  }
  
  // Validate date
  const now = new Date();
  const extractedDate = new Date(validated.date);
  if (isNaN(extractedDate.getTime()) || 
      extractedDate.getFullYear() < 2000 || 
      extractedDate.getFullYear() > now.getFullYear() + 1) {
    // Try alternative date extraction
    const alternativeDate = extractDateAlternative(text);
    if (alternativeDate && !isNaN(alternativeDate.getTime())) {
      validated.date = alternativeDate;
    }
  }
  
  // Add confidence scoring
  validated.extractionConfidence = calculateExtractionConfidence(validated, text);
  
  return validated;
};

// Alternative company name extraction with different patterns
const extractCompanyNameAlternative = (text) => {
  const lines = text.split('\n').slice(0, 10); // First 10 lines
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length > 5 && trimmed.length < 60 && 
        /^[A-Z]/.test(trimmed) && 
        !trimmed.match(/^(Total|Amount|Date|Invoice|Bill|Number|No|Page|Due|Payable|Balance|Sum|Grand|Net|Final|Tax|GST|PAN|TAN)$/i)) {
      return trimmed;
    }
  }
  
  return 'Unknown Company';
};

// Alternative amount extraction with different patterns
const extractAmountAlternative = (text) => {
  // Look for any amount with currency symbol
  const currencyPattern = /[₹Rs]\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/g;
  const matches = [...text.matchAll(currencyPattern)];
  
  let maxAmount = 0;
  for (const match of matches) {
    const amount = parseFloat(match[1].replace(/,/g, ''));
    if (amount > maxAmount && amount < 10000000) {
      maxAmount = amount;
    }
  }
  
  return maxAmount;
};

// Alternative date extraction with different patterns
const extractDateAlternative = (text) => {
  // Look for any date pattern
  const datePattern = /(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/g;
  const matches = [...text.matchAll(datePattern)];
  
  for (const match of matches) {
    try {
      const dateStr = match[1];
      const parts = dateStr.split(/[\/\-\.]/);
      if (parts.length === 3) {
        const day = parseInt(parts[0]);
        const month = parseInt(parts[1]);
        const year = parseInt(parts[2].length === 2 ? '20' + parts[2] : parts[2]);
        
        if (day >= 1 && day <= 31 && month >= 1 && month <= 12 && year >= 2000 && year <= 2030) {
          return new Date(year, month - 1, day);
        }
      }
    } catch (error) {
      continue;
    }
  }
  
  return new Date();
};

// Calculate extraction confidence based on various factors
const calculateExtractionConfidence = (data, text) => {
  let confidence = 0;
  
  // Company name confidence
  if (data.companyName && data.companyName !== 'Unknown Company') {
    confidence += 25;
    if (data.companyName.length >= 5 && data.companyName.length <= 50) {
      confidence += 10;
    }
    if (/Ltd|Limited|Pvt|Private|Corp|Corporation|Company|Co|Inc|LLC/i.test(data.companyName)) {
      confidence += 15;
    }
  }
  
  // Amount confidence
  if (data.totalAmount > 0) {
    confidence += 25;
    if (data.totalAmount >= 10 && data.totalAmount <= 1000000) {
      confidence += 10;
    }
    if (text.includes('₹') || text.includes('Rs') || text.includes('INR')) {
      confidence += 10;
    }
  }
  
  // Date confidence
  const extractedDate = new Date(data.date);
  if (!isNaN(extractedDate.getTime())) {
    confidence += 25;
    const now = new Date();
    if (extractedDate.getFullYear() >= 2020 && extractedDate.getFullYear() <= now.getFullYear() + 1) {
      confidence += 10;
    }
  }
  
  // Category confidence
  if (data.category && data.category !== 'other') {
    confidence += 15;
  }
  
  return Math.min(confidence, 100);
};

module.exports = {
  extractBillData
};
