import fs from 'fs';
import handler from './api/create-order.js';

// 1. Manually load `.env.local` so we don't need any external dependencies
try {
  const envFile = fs.readFileSync('.env.local', 'utf8');
  envFile.split('\n').forEach(line => {
    const [key, ...value] = line.split('=');
    if (key && value && !key.startsWith('#')) {
      process.env[key.trim()] = value.join('=').trim();
    }
  });
  console.log('✅ Loaded environment variables from .env.local');
} catch (error) {
  console.log('⚠️ Could not load .env.local file. Proceeding anyway...');
}

// 2. Mock a Request object normally sent by Webflow
const mockReq = {
  method: 'POST',
  body: {
    title: 'Minimalist Wooden Chair',
    price: 150.00,
    quantity: 2
  }
};

// 3. Mock a Response object that Vercel provides
const mockRes = {
  setHeader: (key, val) => {}, // Ignore headers for this log
  status: function(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json: function(data) {
    if (this.statusCode >= 200 && this.statusCode < 300) {
      console.log('\n🟢 SUCCESS! (Status:', this.statusCode, ')');
      console.log('Checkout URL:', data.checkoutUrl);
      console.log('\nCopy and paste the URL above into your browser!');
    } else {
      console.log('\n🔴 FAILED! (Status:', this.statusCode, ')');
      console.log('Error Message:', data);
    }
  },
  end: function() {
    console.log('Response Ended.');
  }
};

// 4. Run the function
console.log('\n⏳ Initiating Test Request to Shopify...');
await handler(mockReq, mockRes);
