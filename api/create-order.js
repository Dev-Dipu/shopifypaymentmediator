export default async function handler(req, res) {
  // CORS Headers - Allowing Webflow to call this endpoint
  res.setHeader('Access-Control-Allow-Origin', '*'); 
  res.setHeader('Access-Control-Allow-Methods', 'OPTIONS, POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Restrict to POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { title, price, quantity } = req.body;

    // 1. Validate Input (Types and Empty Values)
    if (!title || typeof title !== 'string' || title.trim() === '') {
      return res.status(400).json({ error: 'Invalid or missing field: title' });
    }
    
    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      return res.status(400).json({ error: 'Invalid or missing field: price' });
    }

    if (!quantity || typeof quantity !== 'number' || quantity <= 0) {
      return res.status(400).json({ error: 'Invalid or missing field: quantity' });
    }

    // 2. Load Environment Variables
    const shopifyDomain = process.env.SHOPIFY_STORE_DOMAIN; // e.g., your-store.myshopify.com
    const shopifyToken = process.env.SHOPIFY_TOKEN;

    if (!shopifyDomain || !shopifyToken) {
      console.error('Missing Shopify environment variables');
      return res.status(500).json({ error: 'Server configuration error' });
    }

    // 3. Create Draft Order Payload
    const SHOPIFY_VARIANTS = {
      "Grand Theft Auto VI - (Pre-order) [Windows]": 53243563770122,
      "Grand Theft Auto VI - (Pre-order) [PS5]": 53243563770122,
      "Grand Theft Auto VI - (Pre-order) [XBOX]": 53243563770122
    };

    const productTitle = title.trim();
    
    let lineItem;
    if (SHOPIFY_VARIANTS[productTitle]) {
      lineItem = {
        variant_id: SHOPIFY_VARIANTS[productTitle],
        quantity: quantity,
      };
      
      const platformMatch = productTitle.match(/(\[.*?\])/);
      if (platformMatch) {
        lineItem.properties = [{ name: "Platform", value: platformMatch[1] }];
      }
    } else {
      lineItem = {
        title: productTitle,
        price: parsedPrice.toString(), // Shopify expects string for prices
        quantity: quantity,
      };
    }

    const payload = {
      draft_order: {
        line_items: [lineItem]
      }
    };

    // 4. Send Request to Shopify Admin API
    const shopifyReqUrl = `https://${shopifyDomain}/admin/api/2024-01/draft_orders.json`;
    
    // Built-in fetch works with Node.js 18+ (Default on Vercel)
    const shopifyRes = await fetch(shopifyReqUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': shopifyToken,
      },
      body: JSON.stringify(payload)
    });

    if (!shopifyRes.ok) {
      const errorData = await shopifyRes.json();
      console.error('Shopify API Error:', errorData);
      return res.status(shopifyRes.status).json({ error: 'Failed to create order with Shopify' });
    }

    const data = await shopifyRes.json();

    // 5. Extract Invoice URL (Checkout Link)
    const invoiceUrl = data.draft_order?.invoice_url;

    if (!invoiceUrl) {
      console.error('Invoice URL missing from Shopify response', data);
      return res.status(502).json({ error: 'Invalid response from Shopify' });
    }

    // 6. Return Success Response
    return res.status(200).json({ checkoutUrl: invoiceUrl });

  } catch (error) {
    console.error('Internal Server Error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
