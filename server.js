const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 9000;

/* =======================
   MongoDB Connection
======================= */
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.error("MongoDB error:", err));

/* =======================
   Cloudinary Config
======================= */
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const upload = multer({ storage: multer.memoryStorage() });

/* =======================
   Admin Login
======================= */
const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD_HASH = bcrypt.hashSync("admin@123", 10);

app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body;

  if (username !== ADMIN_USERNAME)
    return res.status(401).json({ message: "Invalid credentials" });

  if (!bcrypt.compareSync(password, ADMIN_PASSWORD_HASH))
    return res.status(401).json({ message: "Invalid credentials" });

  const token = jwt.sign(
    { role: "admin" },
    process.env.JWT_SECRET,
    { expiresIn: "2h" }
  );

  res.json({ token });
});

/* =======================
   Admin Middleware
======================= */
const adminAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.sendStatus(401);

  try {
    jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.sendStatus(403);
  }
};

/* =======================
   MongoDB Schemas
======================= */
const FeatureCardSchema = new mongoose.Schema({
  icon: String,
  title: String,
  tag: { type: String, default: "h3" }  // default heading for feature title
});

const StatCardSchema = new mongoose.Schema({
  value: String,
  valueTag: { type: String, default: "h2" }, // tag for value
  label: String,
  labelTag: { type: String, default: "p" }   // tag for label
});
const CarouselSchema = new mongoose.Schema(
  {
    topSection: {
      heading: {
        tag: { type: String, default: "h1" },
        text: { type: String, default: "" }
      },
      paragraph: {
        tag: { type: String, default: "p" },
        text: { type: String, default: "" }
      },
      brochureLink: String,
      learnMoreLink: String,
profileImages: [
  {
    url: String,
    publicId: String,
    alt: { type: String, default: "" } // ✅ added alt
  }
],
      rating: { type: Number, default: 5 },
      reviewCount: { type: String, default: "0" }
    },
middleSection: {
  images: [
    {
      url: String,
      publicId: String,
      alt: { type: String, default: "" } // ✅ added alt
    }
  ],
  featureCards: [FeatureCardSchema]
},
    bottomStats: [StatCardSchema]
  },
  { timestamps: true }
);


const Carousel = mongoose.model("Carousel", CarouselSchema);

/* =======================
   Cloudinary Upload API
======================= */
app.post("/api/upload", upload.single("image"), async (req, res) => {
  try {
    const result = await cloudinary.uploader.upload(
      `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`,
      { folder: "carousel" }
    );

    res.json({
      url: result.secure_url,
      publicId: result.public_id
    });
  } catch (err) {
    res.status(500).json({ message: "Upload failed" });
  }
});

const getPublicId = (url) => {
  const parts = url.split("/");
  const filename = parts[parts.length - 1];
  return "carousel/" + filename.split(".")[0];
};
app.post("/api/delete-image", async (req, res) => {
  try {
    const { publicId } = req.body;
    if (!publicId) return res.status(400).json({ message: "publicId missing" });

    await cloudinary.uploader.destroy(publicId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Delete failed" });
  }
});


/* =======================
   Carousel APIs
======================= */

// Get carousel
app.get("/api/carousel", async (req, res) => {
  try {
    let data = await Carousel.findOne();

if (!data) {
  data = new Carousel({
    topSection: {
      heading: { tag: "h1", text: "" },
      paragraph: { tag: "p", text: "" },
      brochureLink: "",
      learnMoreLink: "",
      profileImages: [],
      rating: 5,
      reviewCount: "0"
    },
    middleSection: {
      images: [],
      featureCards: []
    },
    bottomStats: []
  });
  await data.save();
}

    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});


// Create / Update carousel (Admin)
app.post("/api/carousel", async (req, res) => {
  try {
    const {
      topSection,
      middleSection,
      bottomStats,
      deletedProfilePublicIds = [],
      deletedSliderPublicIds = []
    } = req.body;

    // Delete images from Cloudinary
    const deletePromises = [];

    deletedProfilePublicIds.forEach(publicId => {
      if (publicId) deletePromises.push(cloudinary.uploader.destroy(publicId));
    });

    deletedSliderPublicIds.forEach(publicId => {
      if (publicId) deletePromises.push(cloudinary.uploader.destroy(publicId));
    });

    // Wait for all deletions (non-blocking in parallel)
    await Promise.allSettled(deletePromises); // ← important: don't fail whole save if one delete fails

    // Now update document
    const updated = await Carousel.findOneAndUpdate(
      {},
      {
        $set: {
          topSection,
          middleSection,
          bottomStats
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    res.json(updated);
  } catch (err) {
    console.error("SAVE/DELETE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
const CardSchema = new mongoose.Schema({
  title: String,
  description: String,
  image: String
});
const TextBlockSchema = new mongoose.Schema({
  tag: { type: String, default: "p" },
  text: { type: String, default: "" }
  
  
});
const SeoSchema = new mongoose.Schema({
  title: { type: String, default: "" },
  description: { type: String, default: "" }, 
   keywords: { type: String, default: "" }
});
const HomePageSeoSchema = new mongoose.Schema(
  {
    seo: SeoSchema
  },
  { timestamps: true }
);
const HomePageSeo = mongoose.model("HomePageSeo", HomePageSeoSchema);
app.get("/api/home-page/seo", async (req, res) => {
  try {
    let seo = await HomePageSeo.findOne();

    if (!seo) {
      // create default SEO if none exists
      seo = new HomePageSeo({
        seo: {
          title: "Dholera Smart City Real Estate & Investment Experts | Akash Infra",
          description:
            "Invest confidently in Dholera Smart City with Akash Infra. Trusted real estate consultants offering verified plots, projects & long-term investment guidance.",
          keywords:
            "Dholera Smart City, Dholera SIR investment, Dholera real estate, Dholera plots, Dholera property consultants, Akash Infra"
        }
      });

      await seo.save();
    }

    res.json(seo);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch homepage SEO" });
  }
});

// POST / update homepage SEO
app.post("/api/home-page/seo", async (req, res) => {
  try {
    const { seo } = req.body; // extract seo
    if (!seo) return res.status(400).json({ message: "SEO data missing" });

    const updatedSeo = await HomePageSeo.findOneAndUpdate(
      {},       // find first doc
      { seo },  // update only seo field
      { new: true, upsert: true }
    );

    res.json(updatedSeo);
  } catch (err) {
    console.error("HOME PAGE SEO SAVE ERROR:", err);
    res.status(500).json({ message: "Failed to save homepage SEO" });
  }
});

const AdminPageSchema = new mongoose.Schema(
  {
    seo: SeoSchema,

    breadcrumb: {
      parent: String,
      current: String
    },

    heroSection: {
      pageTitle: TextBlockSchema,
      image: String,
      imageAlt: { type: String, default: "" } // ✅ add alt only
    },

    aboutSection: {
      smallHeading: TextBlockSchema,
      bigHeading: TextBlockSchema,
      paragraphs: [TextBlockSchema],
      phone: String,
      question: String,
      image: String,
      imageAlt: { type: String, default: "" } // ✅ add alt only
    },

    mission: {
      heading: TextBlockSchema,
      text: TextBlockSchema
    },

    vision: {
      heading: TextBlockSchema,
      text: TextBlockSchema
    },

    modiVision: {
      smallHeading: TextBlockSchema,
      bigHeading: TextBlockSchema,
      paragraphs: [TextBlockSchema],
      image: String,
      imageAlt: { type: String, default: "" } // ✅ add alt only
    },

    strengths: [
      {
        title: TextBlockSchema,
        description: TextBlockSchema,
        image: String,
        imageAlt: { type: String, default: "" } // optional alt for strengths
      }
    ]
  },
  { timestamps: true }
);


const AdminPage = mongoose.model("AdminPage", AdminPageSchema);
app.get("/api/admin-page", async (req, res) => {
  try {
    let page = await AdminPage.findOne();

if (!page) {
  page = new AdminPage({
    seo: {
      title: "About Us | Akash Infra",
      description: "Learn more about Akash Infra, our mission, vision and strengths.",
      keywords: "Akash Infra, About, Mission, Vision" // ✅ Add default keywords
    },
    breadcrumb: { parent: "Home", current: "About" },
    heroSection: { pageTitle: { tag: "h1", text: "About" } },
    aboutSection: {
      smallHeading: { tag: "p", text: "" },
      bigHeading: { tag: "h2", text: "" },
      paragraphs: [{ tag: "p", text: "" }, { tag: "p", text: "" }],
      phone: "",
      question: "",
      image: ""
    },
    mission: { heading: { tag: "h3", text: "" }, text: { tag: "p", text: "" } },
    vision: { heading: { tag: "h3", text: "" }, text: { tag: "p", text: "" } },
    modiVision: { smallHeading: { tag: "p", text: "" }, bigHeading: { tag: "h2", text: "" }, paragraphs: [{ tag: "p", text: "" }], image: "" },
    strengths: [{ title: { tag: "h3", text: "" }, description: { tag: "p", text: "" } }]
  });

  await page.save();
}


    res.json(page);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch admin page" });
  }
});

app.post("/api/admin-page", async (req, res) => {
  try {
    const page = await AdminPage.findOneAndUpdate(
      {},       // find the first document
      req.body, // update with the full object from frontend
      {
        new: true,  // return the updated document
        upsert: true // create if it doesn't exist
      }
    );

    res.json(page);
  } catch (err) {
    console.error("ADMIN PAGE SAVE ERROR:", err);
    res.status(500).json({ message: "Failed to save admin page" });
  }
});
const DholeraConnectivityCardSchema = new mongoose.Schema({
  heading: {
    tag: { type: String, default: "h3" },
    text: { type: String, default: "" }
  },
  text: {
    tag: { type: String, default: "p" },
    text: { type: String, default: "" }
  },
  link: { type: String, default: "" },
  image: { type: String, default: "" },        // Cloudinary URL
  publicId: { type: String, default: "" },     // Cloudinary public_id for deletion
  alt: { type: String, default: "" }           // Accessibility alt text
});

const DholeraSirSchema = new mongoose.Schema({
  seo: {
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    keywords: { type: String, default: "" }
  },
  breadcrumb: {
    parent: { type: String, default: "" },
    current: { type: String, default: "" }
  },
  heroSection: {
    smallHeading: TextBlockSchema,
    bigHeading: TextBlockSchema,
    bannerHeading: TextBlockSchema,
    paragraphs: [TextBlockSchema],
    image: { type: String, default: "" },        // Cloudinary URL
    publicId: { type: String, default: "" },     // For deletion
    alt: { type: String, default: "" }           // Alt text
  },
  importance: {
    heading: TextBlockSchema,
    paragraph: TextBlockSchema,
    cards: [{ text: TextBlockSchema }]
  },
  highlight: {
    image: { type: String, default: "" },        // Cloudinary URL
    publicId: { type: String, default: "" },     // For deletion
    alt: { type: String, default: "" },          // Alt text
    tickList: [TextBlockSchema]
  },
  connectivity: {
    heading: TextBlockSchema,
    paragraph: TextBlockSchema,
    cards: [DholeraConnectivityCardSchema],
    lastCard: {
      heading1: TextBlockSchema,
      heading2: TextBlockSchema,
      buttonText: TextBlockSchema,
      link: { type: String, default: "" }
    }
  }
}, { timestamps: true });

const DholeraSirPage = mongoose.model("DholeraSirPage", DholeraSirSchema);
// GET
app.get("/api/dholera-sir", async (req, res) => {
  try {
    let page = await DholeraSirPage.findOne();
    if (!page) {
      page = new DholeraSirPage(); // creates a default empty page
      await page.save();
    }
    res.json(page);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch Dholera SIR page" });
  }
});

// POST (Admin)
app.post("/api/dholera-sir", async (req, res) => {
  try {
    // ensure lastCard.buttonText is an object
    if (!req.body.connectivity.lastCard.buttonText || typeof req.body.connectivity.lastCard.buttonText !== "object") {
      req.body.connectivity.lastCard.buttonText = { tag: "p", text: "" };
    }

    const page = await DholeraSirPage.findOneAndUpdate({}, req.body, { new: true, upsert: true });
    res.json(page);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save Dholera SIR page" });
  }
});
const OpportunityCardSchema = new mongoose.Schema({
image: {
  url: { type: String, default: "" },
  publicId: { type: String, default: null },
  alt: { type: String, default: "" }  // ← Add this
}, 
  title: TextBlockSchema,
  paragraphs: [TextBlockSchema]
});

// ===== Employment Card Schema =====
const EmploymentCardSchema = new mongoose.Schema({
  heading: TextBlockSchema,
  text: TextBlockSchema
});

// ===== Button Schema =====
const ButtonSchema = new mongoose.Schema({
  text: TextBlockSchema,
  link: { type: String, default: "" }
});

// ===== Main Investment Opportunities Schema =====
const InvestmentOpportunitiesSchema = new mongoose.Schema({
  seo: SeoSchema,

  breadcrumb: {
    parent: { type: String, default: "" },
    current: { type: String, default: "" }
  },

  banner: {
    heading: TextBlockSchema,
  image: {
  url: { type: String, default: "" },
  publicId: { type: String, default: null },
  alt: { type: String, default: "" }  // ← Add this
}
  },

  opporLeft: {
    title: TextBlockSchema,
    paragraphs: [TextBlockSchema],
    button: ButtonSchema
  },

  opporRight: [OpportunityCardSchema], // Array of cards with image as object

  plottingSection: {
image: {
  url: { type: String, default: "" },
  publicId: { type: String, default: null },
  alt: { type: String, default: "" }  // ← Add this
},
    smallHeading: TextBlockSchema,
    bigHeading: TextBlockSchema,
    button: ButtonSchema,
    rightParagraph: TextBlockSchema
  },

  govtSection: {
image: {
  url: { type: String, default: "" },
  publicId: { type: String, default: null },
  alt: { type: String, default: "" }  // ← Add this
}, 
    smallHeading: TextBlockSchema,
    bigHeading: TextBlockSchema,
    paragraphs: [TextBlockSchema]
  },

  employmentSection: {
    mainHeading: TextBlockSchema,
    subText: TextBlockSchema,
    cards: [EmploymentCardSchema]
  },

  sustainabilitySection: {
    smallHeading: TextBlockSchema,
    bigHeading: TextBlockSchema,
    paragraphs: [TextBlockSchema],
image: {
  url: { type: String, default: "" },
  publicId: { type: String, default: null },
  alt: { type: String, default: "" }  // ← Add this
}
  },

  ctaSection: {
    heading: TextBlockSchema,
    paragraphs: [TextBlockSchema],
    button: ButtonSchema
  }
}, { timestamps: true });

const InvestmentOpportunities = mongoose.model(
  "InvestmentOpportunities",
  InvestmentOpportunitiesSchema
);

/* ===== GET API ===== */
app.get("/api/investment-opportunities", async (req, res) => {
  try {
    let page = await InvestmentOpportunities.findOne();

    if (!page) {
      page = new InvestmentOpportunities({
        seo: {
          title: "",
          description: "",
          keywords: ""
        },

        breadcrumb: {
          parent: "Home",
          current: "Investment Opportunities"
        },

      banner: {
  heading: { tag: "h1", text: "" },
  image: { url: "", publicId: null }
},

        opporLeft: {
          title: { tag: "h2", text: "" },
          paragraphs: [
            { tag: "p", text: "" },
            { tag: "p", text: "" }
          ],
          button: {
            text: { tag: "p", text: "" },
            link: ""
          }
        },

        opporRight: [
          {
            image: { url: "", publicId: null },
            title: { tag: "h3", text: "" },
            paragraphs: [
              { tag: "p", text: "" },
              { tag: "p", text: "" }
            ]
          },
          {
           image: { url: "", publicId: null }, 
            title: { tag: "h3", text: "" },
            paragraphs: [
              { tag: "p", text: "" },
              { tag: "p", text: "" }
            ]
          },
          {
           image: { url: "", publicId: null }, 
            title: { tag: "h3", text: "" },
            paragraphs: [
              { tag: "p", text: "" },
              { tag: "p", text: "" }
            ]
          }
        ],

        plottingSection: {
          image: { url: "", publicId: null }, 
          smallHeading: { tag: "h4", text: "" },
          bigHeading: { tag: "h2", text: "" },
          button: {
            text: { tag: "p", text: "" },
            link: ""
          },
          rightParagraph: { tag: "p", text: "" }
        },

        govtSection: {
         image: { url: "", publicId: null }, 
          smallHeading: { tag: "h4", text: "" },
          bigHeading: { tag: "h2", text: "" },
          paragraphs: [
            { tag: "p", text: "" },
            { tag: "p", text: "" }
          ]
        },

  employmentSection: {
  mainHeading: { tag: "h2", text: "" },
  subText: { tag: "p", text: "" },
  cards: [
    { heading: { tag: "h3", text: "" }, text: { tag: "p", text: "" } },
    { heading: { tag: "h3", text: "" }, text: { tag: "p", text: "" } },
    { heading: { tag: "h3", text: "" }, text: { tag: "p", text: "" } },
    { heading: { tag: "h3", text: "" }, text: { tag: "p", text: "" } },
    { heading: { tag: "h3", text: "" }, text: { tag: "p", text: "" } },
    { heading: { tag: "h3", text: "" }, text: { tag: "p", text: "" } }
  ]
},

        sustainabilitySection: {
          smallHeading: { tag: "h4", text: "" },
          bigHeading: { tag: "h2", text: "" },
          paragraphs: [
            { tag: "p", text: "" },
            { tag: "p", text: "" }
          ],
        image: { url: "", publicId: null }, 
        },

        ctaSection: {
          heading: { tag: "h2", text: "" },
          paragraphs: [
            { tag: "p", text: "" },
            { tag: "p", text: "" }
          ],
          button: {
            text: { tag: "p", text: "" },
            link: ""
          }
        }
      });

      await page.save();
    }

    res.json(page);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch Investment Opportunities page" });
  }
});


/* ===== POST API (Admin) ===== */
app.post("/api/investment-opportunities", async (req, res) => {
  try {
    const page = await InvestmentOpportunities.findOneAndUpdate(
      {},
      req.body,
      { new: true, upsert: true }
    );

    res.json(page);
  } catch (err) {
    console.error("INVESTMENT OPPORTUNITIES SAVE ERROR:", err);
    res.status(500).json({ message: "Failed to save Investment Opportunities page" });
  }
});
const PricingCardSchema = new mongoose.Schema({
  title: TextBlockSchema,

  price: {
    label: { type: String, default: "Starts from" },
    value: { type: String, default: "" }
  },

  planName: TextBlockSchema,

  points: [TextBlockSchema],

  button: ButtonSchema
});
const PricingPageSchema = new mongoose.Schema(
  {
    /* ===== SEO ===== */
    seo: SeoSchema,

    /* ===== Breadcrumb ===== */
    breadcrumb: {
      parent: { type: String, default: "Home" },
      current: { type: String, default: "Pricing" }
    },

    /* ===== Banner ===== */
    banner: {
      heading: TextBlockSchema,
      image: { type: String, default: "" }
    },

    /* ===== Intro Section ===== */
introSection: {
  smallHeading: TextBlockSchema,
  bigHeading: TextBlockSchema,
  paragraphs: [TextBlockSchema],
  image: {
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    alt: { type: String, default: "" }
  }
},

    /* ===== Pricing Cards (3 only) ===== */
    pricingCards: [PricingCardSchema],

    /* ===== CTA Section ===== */
    ctaSection: {
      heading: TextBlockSchema,
      paragraph: TextBlockSchema,
      buttons: [ButtonSchema] // exactly 2 buttons
    }
  },
  { timestamps: true }
);
const PricingPage = mongoose.model("PricingPage", PricingPageSchema);
app.get("/api/pricing", async (req, res) => {
  try {
    let page = await PricingPage.findOne();

   if (!page) {
  page = new PricingPage({
    seo: {
      title: "",
      description: "",
      keywords: ""
    },

    breadcrumb: {
      parent: "",
      current: ""
    },

    banner: {
      heading: { tag: "h1", text: "" },
      image: "" // ✅ DEFAULT IMAGE OK
    },

    introSection: {
      smallHeading: { tag: "p", text: "" },
      bigHeading: { tag: "h2", text: "" },
      paragraphs: [],
      image: {
        url: "", // ✅ DEFAULT IMAGE
        publicId: "",
        alt: ""
      }
    },

    pricingCards: [
      {
        title: { tag: "h3", text: "" },
        price: { label: "", value: "" },
        planName: { tag: "h3", text: "" },
        points: [],
        button: {
          text: { tag: "p", text: "" },
          link: ""
        }
      },
      {
        title: { tag: "h3", text: "" },
        price: { label: "", value: "" },
        planName: { tag: "h3", text: "" },
        points: [],
        button: {
          text: { tag: "p", text: "" },
          link: ""
        }
      },
      {
        title: { tag: "h3", text: "" },
        price: { label: "", value: "" },
        planName: { tag: "h3", text: "" },
        points: [],
        button: {
          text: { tag: "p", text: "" },
          link: ""
        }
      }
    ],

    ctaSection: {
      heading: { tag: "h2", text: "" },
      paragraph: { tag: "p", text: "" },
      buttons: [
        { text: { tag: "p", text: "" }, link: "" },
        { text: { tag: "p", text: "" }, link: "" }
      ]
    }
  });

  await page.save();
}

    res.json(page);
  } catch (err) {
    console.error("PRICING GET ERROR:", err);
    res.status(500).json({ message: "Failed to fetch Pricing page" });
  }
});
app.post("/api/pricing", async (req, res) => {
  try {
    const page = await PricingPage.findOneAndUpdate(
      {},
      req.body,
      { new: true, upsert: true }
    );

    res.json(page);
  } catch (err) {
    console.error("PRICING SAVE ERROR:", err);
    res.status(500).json({ message: "Failed to save Pricing page" });
  }
});
const GallerySchema = new mongoose.Schema({
  seo: SeoSchema,

  breadcrumb: {
    parent: { type: String, default: "Home" },
    current: { type: String, default: "Gallery" }
  },

  banner: {
    heading: TextBlockSchema,
    image: { type: String, default: "" }
  },

  mainTitle: TextBlockSchema, // the H2 title above the gallery grid

images: [
  {
    url: { type: String, default: "" }, 
    publicId: { type: String, default: "" }, // store Cloudinary publicId
    alt: { type: String, default: "" } 
  }
]
}, { timestamps: true });

const GalleryPage = mongoose.model("GalleryPage", GallerySchema);

app.get("/api/gallery", async (req, res) => {
  try {
    let page = await GalleryPage.findOne();

    if (!page) {
      // Create default empty gallery page without default images
      page = new GalleryPage({
        seo: {
          title: "Dholera Smart City Gallery",
          description: "Explore the gallery of Dholera Smart City showcasing urban planning, infrastructure, green spaces, residential and commercial zones.",
          keywords: "Dholera Smart City, Gallery, Urban Planning, Residential Zones, Commercial Zones, Green Spaces, Infrastructure, Smart City Images"
        },
        breadcrumb: { parent: "Home", current: "Gallery" },
        banner: {
          heading: { tag: "h1", text: "Gallery" },
          image: ""
        },
        mainTitle: { tag: "h2", text: "" },
        images: [] // ✅ empty array
      });

      await page.save();
    }

    res.json(page);
  } catch (err) {
    console.error("GALLERY GET ERROR:", err);
    res.status(500).json({ message: "Failed to fetch Gallery page" });
  }
});


// ===== POST API (Admin) =====
app.post("/api/gallery", async (req, res) => {
  try {
    // Ensure max 20 images
    if (req.body.images && req.body.images.length > 20) {
      req.body.images = req.body.images.slice(0, 20);
    }

    const page = await GalleryPage.findOneAndUpdate({}, req.body, { new: true, upsert: true });
    res.json(page);
  } catch (err) {
    console.error("GALLERY SAVE ERROR:", err);
    res.status(500).json({ message: "Failed to save Gallery page" });
  }
});


const ContactFormSchema = new mongoose.Schema(
  {
    button: {
      text: TextBlockSchema
    }
  },
  { _id: false }
);

const ContactInfoSchema = new mongoose.Schema(
  {
    heading: TextBlockSchema,
    paragraph: TextBlockSchema,

    phoneText: { type: String, default: "" },
    emailText: { type: String, default: "" },
    address1: { type: String, default: "" },
    address2: { type: String, default: "" }
  },
  { _id: false }
);

const ContactPageSchema = new mongoose.Schema(
  {
    /* ===== SEO ===== */
    seo: SeoSchema,

    /* ===== Breadcrumb ===== */
    breadcrumb: {
      parent: { type: String, default: "Home" },
      current: { type: String, default: "Contact" }
    },

    /* ===== Banner ===== */
    banner: {
      heading: TextBlockSchema,
      image: { type: String, default: "" }
    },

    /* ===== Left Form (STATIC) ===== */
    formSection: ContactFormSchema,

    /* ===== Right Info (DYNAMIC) ===== */
    infoSection: ContactInfoSchema,
  },
  { timestamps: true }
);

const ContactPage = mongoose.model("ContactPage", ContactPageSchema);
app.get("/api/contact", async (req, res) => {
  try {
    let page = await ContactPage.findOne();

    if (!page) {
      page = new ContactPage({
        seo: {
          title: "",
          description:
            "",
          keywords:
            ""
        },

        breadcrumb: {
          parent: "Home",
          current: "Contact"
        },

        banner: {
          heading: { tag: "h1", text: "Contact" },
          image: "/images/bg-image.png"
        },

        formSection: {
          button: {
            text: { tag: "p", text: "Submit" }
          }
        },

        infoSection: {
          heading: { tag: "h2", text: "" },
          paragraph: { tag: "p", text: "" },
          phoneText: "",
          emailText: "",
          address1: "",
          address2: ""
        }
      });

      await page.save();
    }

    res.json(page);
  } catch (err) {
    console.error("CONTACT GET ERROR:", err);
    res.status(500).json({ message: "Failed to fetch Contact page" });
  }
});


app.post("/api/contact", async (req, res) => {
  try {
    const page = await ContactPage.findOneAndUpdate(
      {},
      req.body,
      { new: true, upsert: true }
    );

    res.json(page);
  } catch (err) {
    console.error("CONTACT SAVE ERROR:", err);
    res.status(500).json({ message: "Failed to save Contact page" });
  }
});
const ContactQuerySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, default: "" },
    message: { type: String, required: true },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const ContactQuery = mongoose.model("ContactQuery", ContactQuerySchema);
app.post("/api/contact-queries/submit", async (req, res) => {
  try {
    const { name, email, phone, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({ message: "Name, email, and message are required" });
    }

    const query = new ContactQuery({ name, email, phone, message });
    await query.save();

    res.json({ success: true, message: "Message received successfully!" });
  } catch (err) {
    console.error("CONTACT FORM ERROR:", err);
    res.status(500).json({ message: "Failed to submit message" });
  }
});
app.get("/api/contact-queries/all", async (req, res) => {
  try {
    const queries = await ContactQuery.find().sort({ createdAt: -1 });
    res.json(queries);
  } catch (err) {
    console.error("FETCH CONTACT QUERIES ERROR:", err);
    res.status(500).json({ message: "Failed to fetch queries" });
  }
});

// ====== PLANNING PAGE SCHEMA (Add this where other models are defined) ======
const PlanningPageSchema = new mongoose.Schema({
  seo: SeoSchema,

  breadcrumb: {
    parent: { type: String, default: "Home" },
    current: { type: String, default: "Planning" }
  },

  banner: {
    heading: TextBlockSchema
  },

  // Main Intro Section
  introSection: {
    smallHeading: TextBlockSchema,
    bigHeading: TextBlockSchema,
    paragraphs: [TextBlockSchema],
    image: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      alt: { type: String, default: "" }
    },
    button: ButtonSchema
  },

  // Activation Area
  activationArea: {
    title: TextBlockSchema,
    paragraph: TextBlockSchema,
    infoList: [
      {
        label: { type: String, default: "" },
        value: { type: String, default: "" }
      }
    ],
    image: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      alt: { type: String, default: "" }
    }
  },

  // TP Schemes & Sub-TPs
  tpSchemes: {
    title: TextBlockSchema,
    tps: [
      {
        tpNumber: { type: Number, required: true },
        subTPs: [String],
        villages: { type: String, default: "" },
        population: { type: String, default: "" }
      }
    ]
  },

  // Zoning Section
  zoning: {
    heading: TextBlockSchema,
    description: TextBlockSchema,
    zones: [
      {
        image: {
          url: { type: String, default: "" },
          publicId: { type: String, default: "" },
          alt: { type: String, default: "" }
        },
        title: { type: String, default: "" },
        description: { type: String, default: "" },
        button: {
          text: { type: String, default: "Enquire Now" },
          link: { type: String, default: "/enquiry-form" }
        }
      }
    ]
  },

  // Infrastructure Section
  infrastructure: {
    heading: TextBlockSchema,
    paragraph: TextBlockSchema,
    image: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      alt: { type: String, default: "" }
    },
    stats: [
      {
        iconText: { type: String, default: "" }
      }
    ]
  },

  // Smart City Features
  smartCityFeatures: {
    heading: TextBlockSchema,
    introParagraph: TextBlockSchema,
    leftFeatures: [String],
    carouselImages: [
      {
        url: { type: String, required: true },
        publicId: { type: String, default: "" },
        alt: { type: String, default: "" }
      }
    ],
    rightFeatures: [String]
  },

  // Sustainability Highlights
  sustainability: {
    heading: TextBlockSchema,
    paragraph: TextBlockSchema,
    topCards: [
      {
        iconType: { type: String, default: "" },
        title: { type: String, default: "" },
        description: { type: String, default: "" }
      }
    ],
    bottomCards: [
      {
        iconType: { type: String, default: "" },
        title: { type: String, default: "" },
        description: { type: String, default: "" }
      }
    ]
  },

  // Investment Section (Why Invest + Static Form)
  investment: {
    heading: TextBlockSchema,
    introParagraph: TextBlockSchema,
    contentHeading: TextBlockSchema,
    contentParagraph: TextBlockSchema,
    image: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      alt: { type: String, default: "" }
    },
    form: {
      heading: TextBlockSchema,
      subject: { type: String, default: "New Investment Enquiry – Akash Infra" },
      buttonText: { type: String, default: "Submit" }
      // Fields are now STATIC in frontend — no array in DB
    }
  }
}, { timestamps: true });

const PlanningPage = mongoose.model("PlanningPage", PlanningPageSchema);

// ====== GET /api/planning ======
app.get("/api/planning", async (req, res) => {
  try {
    let page = await PlanningPage.findOne();

    if (!page) {
      page = new PlanningPage({
        seo: {
          title: "Dholera Smart City Planning & Development",
          description: "Discover the planning, TP schemes, zoning, sustainability, and infrastructure of Dholera Smart City.",
          keywords: "Dholera Smart City Planning, TP Schemes, Zoning, Sustainable Development, Investment Opportunities"
        },

        breadcrumb: {
          parent: "Home",
          current: "Planning"
        },

        banner: {
          heading: { tag: "h1", text: "Planning" }
        },

        introSection: {
          smallHeading: { tag: "p", text: "" },
          bigHeading: { tag: "h2", text: "" },
          paragraphs: [
            { tag: "p", text: "" },
            { tag: "p", text: "" }
          ],
          image: { url: "", publicId: "", alt: "" },
          button: {
            text: { tag: "span", text: "" },
            link: ""
          }
        },

        activationArea: {
          title: { tag: "h2", text: "" },
          paragraph: { tag: "p", text: "" },
          infoList: [],
          image: { url: "", publicId: "", alt: "" }
        },

        tpSchemes: {
          title: { tag: "h2", text: "" },
          tps: []
        },

        zoning: {
          heading: { tag: "h2", text: "" },
          description: { tag: "p", text: "" },
          zones: []
        },

        infrastructure: {
          heading: { tag: "h2", text: "" },
          paragraph: { tag: "p", text: "" },
          image: { url: "", publicId: "", alt: "" },
          stats: []
        },

        smartCityFeatures: {
          heading: { tag: "h2", text: "" },
          introParagraph: { tag: "p", text: "" },
          leftFeatures: [],
          carouselImages: [],
          rightFeatures: []
        },

        sustainability: {
          heading: { tag: "h2", text: "" },
          paragraph: { tag: "p", text: "" },
          topCards: [],
          bottomCards: []
        },

        investment: {
          heading: { tag: "h2", text: "" },
          introParagraph: { tag: "p", text: "" },
          contentHeading: { tag: "h3", text: "" },
          contentParagraph: { tag: "p", text: "" },
          image: { url: "", publicId: "", alt: "" },
          form: {
            heading: { tag: "h3", text: "Get Investment Details" },
            subject: "New Investment Enquiry – Akash Infra",
            buttonText: "Submit"
            // No fields array — form is static in frontend
          }
        }
      });

      await page.save();
    }

    res.json(page);
  } catch (err) {
    console.error("PLANNING GET ERROR:", err);
    res.status(500).json({ message: "Failed to fetch Planning page" });
  }
});

// ====== POST /api/planning ======
app.post("/api/planning", async (req, res) => {
  try {
    const newData = req.body;

    // Fetch current document to compare images
    const oldPage = await PlanningPage.findOne();

    const oldPublicIds = new Set();

    const extractPublicIds = (obj) => {
      if (!obj) return;
      if (typeof obj.publicId === "string" && obj.publicId) {
        oldPublicIds.add(obj.publicId);
      }
      if (Array.isArray(obj)) {
        obj.forEach(extractPublicIds);
      } else if (obj && typeof obj === "object") {
        Object.values(obj).forEach(extractPublicIds);
      }
    };

    if (oldPage) {
      extractPublicIds(oldPage.toObject());
    }

    const newPublicIds = new Set();

    const extractNewPublicIds = (obj) => {
      if (!obj) return;
      if (typeof obj.publicId === "string" && obj.publicId) {
        newPublicIds.add(obj.publicId);
      }
      if (Array.isArray(obj)) {
        obj.forEach(extractNewPublicIds);
      } else if (obj && typeof obj === "object") {
        Object.values(obj).forEach(extractNewPublicIds);
      }
    };

    extractNewPublicIds(newData);

    // Images to delete from Cloudinary
    const toDelete = [...oldPublicIds].filter(id => !newPublicIds.has(id));

    if (toDelete.length > 0) {
      console.log("Deleting unused images from Cloudinary:", toDelete);
      await Promise.all(
        toDelete.map(async (publicId) => {
          try {
            await cloudinary.uploader.destroy(publicId);
            console.log("Deleted:", publicId);
          } catch (err) {
            console.error("Failed to delete:", publicId, err);
          }
        })
      );
    }

    // Update or insert the document
    const page = await PlanningPage.findOneAndUpdate(
      {},
      newData,
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    );

    res.json(page);
  } catch (err) {
    console.error("PLANNING SAVE ERROR:", err);
    res.status(500).json({ message: "Failed to save Planning page" });
  }
});
const HighlightSchema = new mongoose.Schema({
  heading: TextBlockSchema, // e.g. 20+
  description: TextBlockSchema // e.g. Years Experience
});

const AboutSectionSchema = new mongoose.Schema(
  {
    /* =====================
       LEFT SIDE (Images)
    ===================== */
leftImages: [
  {
    url: String,
    publicId: String,
    alt: { type: String, default: "" }
  }
],

    /* =====================
       RIGHT SIDE CONTENT
    ===================== */
    rightContent: {
      subtitle: TextBlockSchema,
      heading: TextBlockSchema,
      description: TextBlockSchema
    },

    /* =====================
       WHITE BOX POINTS
    ===================== */
    points: {
      type: [String],
      default: []
    },

    /* =====================
       HIGHLIGHT BOX
    ===================== */
    highlightBox: HighlightSchema,

    /* =====================
       BOTTOM SECTION
    ===================== */

bottomSection: {
  logoImage: {
    url: String,
    publicId: String,
    alt: { type: String, default: "" }
  },
  logoText: TextBlockSchema,
  button: ButtonSchema
}
  },
  { timestamps: true }
);

const AboutSection = mongoose.model("AboutSection", AboutSectionSchema);
app.get("/api/about-section", async (req, res) => {
  try {
    let data = await AboutSection.findOne();

    if (!data) {
      data = new AboutSection({
        leftImages: [],
        rightContent: {
          subtitle: { tag: "p", text: "" },
          heading: { tag: "h2", text: "" },
          description: { tag: "p", text: "" }
        },
        points: [],
        highlightBox: {
          heading: { tag: "h3", text: "" },
          description: { tag: "p", text: "" }
        },
        bottomSection: {
          logoImage: "",
          logoText: { tag: "p", text: "" },
          button: {
            text: { tag: "p", text: "" },
            link: ""
          }
        }
      });

      await data.save();
    }

    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});
app.post("/api/about-section", async (req, res) => {
  try {
    let about = await AboutSection.findOne();

    // Store old publicIds BEFORE we overwrite the data
    const oldLeftImageIds = about ? (about.leftImages || []).map(img => img.publicId).filter(Boolean) : [];
    const oldLogoId = about?.bottomSection?.logoImage?.publicId || null;

    if (!about) {
      about = new AboutSection(req.body);
    } else {
      // Update the fields with new data from frontend
      about.leftImages = req.body.leftImages || [];
      about.rightContent = req.body.rightContent || about.rightContent;
      about.points = req.body.points || [];
      about.highlightBox = req.body.highlightBox || about.highlightBox;
      about.bottomSection = {
        ...about.bottomSection,
        ...req.body.bottomSection,
        logoImage: req.body.bottomSection?.logoImage || null
      };

      // Required for Mongoose to detect changes in nested objects
      about.markModified("rightContent");
      about.markModified("highlightBox");
      about.markModified("bottomSection");
    }

    // Save the updated document
    await about.save();

    // Now get the NEW publicIds after save
    const newLeftImageIds = (about.leftImages || []).map(img => img.publicId).filter(Boolean);
    const newLogoId = about.bottomSection?.logoImage?.publicId || null;

    // Find which images were removed/replaced
    const leftIdsToDelete = oldLeftImageIds.filter(id => !newLeftImageIds.includes(id));
    const logoIdsToDelete = oldLogoId && oldLogoId !== newLogoId ? [oldLogoId] : [];

    const allIdsToDelete = [...leftIdsToDelete, ...logoIdsToDelete];

    // Delete removed images from Cloudinary
    if (allIdsToDelete.length > 0) {
      await Promise.all(
        allIdsToDelete.map(async (publicId) => {
          try {
            await cloudinary.uploader.destroy(publicId);
            console.log(`Successfully deleted from Cloudinary: ${publicId}`);
          } catch (deleteErr) {
            console.error(`Failed to delete ${publicId} from Cloudinary:`, deleteErr);
            // Don't throw — we don't want one failed delete to break the whole save
          }
        })
      );
    }

    res.json(about);
  } catch (err) {
    console.error("ABOUT SAVE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
const FeatureGridItemSchema = new mongoose.Schema(
  {
    icon: {
      type: String, // dropdown selection
      enum: [
        "FaIndustry",
        "FaRoad",
        "FaLeaf",
        "FaStar",
        "FaBuilding",
        "FaPlane",
        "FaSolarPanel",
        "FaProjectDiagram"
      ],
      default: "FaIndustry"
    },

    number: {
      type: String,
      default: ""
    },

    title: TextBlockSchema,

    description: TextBlockSchema,

    learnMore: ButtonSchema
  },
  { _id: false }
);
const FeatureSectionSchema = new mongoose.Schema(
  {
    heading: TextBlockSchema,

    subtext: TextBlockSchema,

    grid: {
      type: [FeatureGridItemSchema],
      default: []
    }
  },
  { timestamps: true }
);

const FeatureSection = mongoose.model(
  "FeatureSection",
  FeatureSectionSchema
);
app.get("/api/feature-section", async (req, res) => {
  try {
    let section = await FeatureSection.findOne();

    if (!section) {
      section = new FeatureSection({
        heading: { tag: "h2", text: "" },
        subtext: { tag: "p", text: "" },
        grid: []
      });

      await section.save();
    }

    res.json(section);
  } catch (err) {
    console.error("FEATURE SECTION GET ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
app.post("/api/feature-section", async (req, res) => {
  try {
    let section = await FeatureSection.findOne();

    if (!section) {
      section = new FeatureSection(req.body);
    } else {
      section.heading = req.body.heading || {};
      section.subtext = req.body.subtext || {};
      section.grid = req.body.grid || [];

      section.markModified("heading");
      section.markModified("subtext");
      section.markModified("grid");
    }

    await section.save();
    res.json(section);
  } catch (err) {
    console.error("FEATURE SECTION SAVE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
const FeatureItemSchema = new mongoose.Schema(
  {
    icon: {
      type: String, // react-icons name
      enum: [
        "FaMapMarkerAlt",
        "FaRoad",
        "FaBolt",
        "FaLink"
      ],
      default: "FaMapMarkerAlt"
    },
    text: {
      type: String,
      default: ""
    }
  },
  { _id: false }
);
const FeaturedPropertySchema = new mongoose.Schema(
  {
    image: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      alt: { type: String, default: "" }
    },

    badge: {
      type: String,
      default: ""
    },

    price: TextBlockSchema,  // ← Changed to TextBlockSchema

    title: TextBlockSchema,

    location: {
      type: String,
      default: ""
    },

    features: {
      type: [FeatureItemSchema],
      default: []
    },

    arrowLink: {
      type: String,
      default: ""
    }
  },
  { _id: false }
);
const FeaturedInvestmentSchema = new mongoose.Schema(
  {
    heading: TextBlockSchema,

    paragraph: TextBlockSchema,

    viewButton: {
      text: {
        type: String,
        default: ""
      },
      link: {
        type: String,
        default: ""
      }
    },

    cards: {
      type: [FeaturedPropertySchema],
      default: []
    }
  },
  { timestamps: true }
);
const FeaturedInvestment = mongoose.model(
  "FeaturedInvestment",
  FeaturedInvestmentSchema
);
app.get("/api/featured-investment", async (req, res) => {
  try {
    let section = await FeaturedInvestment.findOne();

    if (!section) {
      section = new FeaturedInvestment({
        heading: { tag: "h2", text: "" },
        paragraph: { tag: "p", text: "" },
        viewButton: {
          text: "",
          link: ""
        },
        cards: []
      });

      await section.save();
    }

    res.json(section);
  } catch (err) {
    console.error("FEATURED INVESTMENT GET ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
app.post("/api/featured-investment", async (req, res) => {
  try {
    let section = await FeaturedInvestment.findOne();

    if (!section) {
      section = new FeaturedInvestment(req.body);
    } else {
      section.heading = req.body.heading || {};
      section.paragraph = req.body.paragraph || {};
      section.viewButton = req.body.viewButton || {};
      section.cards = req.body.cards || [];

      section.markModified("heading");
      section.markModified("paragraph");
      section.markModified("viewButton");
      section.markModified("cards");
    }

    await section.save();
    res.json(section);
  } catch (err) {
    console.error("FEATURED INVESTMENT SAVE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
const ProcessCardSchema = new mongoose.Schema({
  image: {
    url: String,
    publicId: String,
    alt: { type: String, default: "" }
  },
  title: { 
    tag: { type: String, default: "h3" }, 
    text: { type: String, default: "" } 
  },
  para: { 
    tag: { type: String, default: "p" }, 
    text: { type: String, default: "" } 
  }
});

/* ================= MAIN ================= */
const ProcessSectionSchema = new mongoose.Schema(
  {
    heading: TextBlockSchema,   // ✅ reused
    subtext: TextBlockSchema,   // ✅ reused
    cards: {
      type: [ProcessCardSchema],
      default: []
    }
  },
  { timestamps: true }
);

const ProcessSection = mongoose.model(
  "ProcessSection",
  ProcessSectionSchema
);
/* ================= GET ================= */
app.get("/api/process-section", async (req, res) => {
  try {
    let section = await ProcessSection.findOne();

    if (!section) {
      section = new ProcessSection({
        heading: { tag: "h2", text: "" },
        subtext: { tag: "p", text: "" },
        cards: []
      });
      await section.save();
    }

    res.json(section);
  } catch (err) {
    console.error("PROCESS SECTION GET ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});

/* ================= SAVE ================= */
app.post("/api/process-section", async (req, res) => {
  try {
    let section = await ProcessSection.findOne();

    if (!section) {
      section = new ProcessSection(req.body);
    } else {
      // 1️⃣ Remove images marked for deletion
      const oldCards = section.cards || [];
      const newCards = req.body.cards || [];

      for (const oldCard of oldCards) {
        const exists = newCards.find(c => c._id === oldCard._id);
        if (!exists && oldCard.image?.publicId) {
          // Delete from Cloudinary
          await cloudinary.uploader.destroy(oldCard.image.publicId);
        }
      }

      // 2️⃣ Replace existing cards & add new
      section.heading = req.body.heading || {};
      section.subtext = req.body.subtext || {};
      section.cards = req.body.cards || [];

      section.markModified("heading");
      section.markModified("subtext");
      section.markModified("cards");
    }

    await section.save();
    res.json(section);
  } catch (err) {
    console.error("PROCESS SECTION SAVE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
const ImageSchema = new mongoose.Schema(
  {
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    alt: { type: String, default: "" }
  },
  { _id: false }
);



const LeftCardSchema = new mongoose.Schema(
  {
    image: ImageSchema,
    title: TextBlockSchema,      // { tag, text }
    button: ButtonSchema         // { text:{tag,text}, link }
  },
  { _id: false }
);

const GalleryCardSchema = new mongoose.Schema(
  {
    image: ImageSchema,
    title: TextBlockSchema,      // { tag, text }
    link: { type: String, default: "" }
  },
  { _id: false }
);
// RIGHT CONTENT
const RightContentSchema = new mongoose.Schema(
  {
    subtitle: TextBlockSchema,
    mainHeading: TextBlockSchema,
    paragraph: TextBlockSchema,
    statNumber: TextBlockSchema,
    statText: TextBlockSchema,
    button: ButtonSchema
  },
  { _id: false }
);

// MAIN CONNECTIVITIES SCHEMA
const ConnectivitiesSchema = new mongoose.Schema(
  {
    leftCards: { type: [LeftCardSchema], default: [] }, // 2 cards
    rightContent: RightContentSchema,
    gallery: { type: [GalleryCardSchema], default: [] } // 4 images
  },
  { timestamps: true }
);

const Connectivities = mongoose.model("Connectivities", ConnectivitiesSchema);
app.get("/api/connectivities", async (req, res) => {
  try {
    let section = await Connectivities.findOne();

    if (!section) {
      section = new Connectivities({
 leftCards: [
  {
    image: { url: "", publicId: "", alt: "" },
    title: { tag: "h4", text: "" },
    button: {
      text: { tag: "p", text: "" },
      link: ""
    }
  }
],

        rightContent: {
          subtitle: { tag: "p", text: "" },
          mainHeading: { tag: "h2", text: "" },
          paragraph: {
            tag: "p",
            text:
              ""
          },
          statNumber: { tag: "p", text: "" },
          statText: {
            tag: "p",
            text: ""
          },
          button: {
            text: { tag: "p", text: "" },
            link: ""
          }
        },

        gallery: [
          {
            image: {
              url: "",
              publicId: "",
              alt: ""
            },
            title: { tag: "h4", text: "" },
            link: ""
          },
          {
            image: {
              url: "",
              publicId: "",
              alt: ""
            },
            title: { tag: "h4", text: "" },
            link: ""
          },
          {
            image: {
              url: "",
              publicId: "",
              alt: ""
            },
            title: { tag: "h4", text: "" },
            link: ""
          },
          {
            image: {
              url: "",
              publicId: "",
              alt: ""
            },
            title: { tag: "h4", text: "" },
            link: ""
          }
        ]
      });

      await section.save();
    }

    res.json(section);
  } catch (err) {
    console.error("CONNECTIVITIES GET ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});


// POST Connectivities
app.post("/api/connectivities", async (req, res) => {
  try {
    let section = await Connectivities.findOne();

    if (!section) {
      section = new Connectivities(req.body);
    } else {
      section.leftCards = req.body.leftCards || [];
      section.rightContent = req.body.rightContent || {};
      section.gallery = req.body.gallery || [];

      section.markModified("leftCards");
      section.markModified("rightContent");
      section.markModified("gallery");
    }

    await section.save();
    res.json(section);
  } catch (err) {
    console.error("CONNECTIVITIES SAVE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
const TeamMemberSchema = new mongoose.Schema({
  name: {
    type: TextBlockSchema,
    default: () => ({ tag: "span", text: "" })   // or just String if you prefer
  },
  role: {
    type: TextBlockSchema,
    default: () => ({ tag: "span", text: "" })
  },
  button: ButtonSchema,          // ← reused
  image: ImageSchema             // ← reused
}, { _id: true });               // member needs own _id

// ── Main Team Section ──────────────────────────────────────────────
const TeamSectionSchema = new mongoose.Schema({
  heading: TextBlockSchema,      // ← reused
  description: TextBlockSchema,  // ← reused
  members: [TeamMemberSchema]
}, { timestamps: true });

const TeamSection = mongoose.model("TeamSection", TeamSectionSchema);
app.get("/api/team-section", async (req, res) => {
  try {
    const data = await TeamSection.findOne();
    res.json(data || {});
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch team section" });
  }
});


app.post("/api/team-section", async (req, res) => {
  try {
    const { heading, description, members, deletedPublicIds = [] } = req.body;

    // Helper to normalize any text block
    const normalizeTextBlock = (block, defaultTag = "span") => {
      if (!block) return { tag: defaultTag, text: "" };
      // if block is string, convert to { tag, text }
      if (typeof block === "string") return { tag: defaultTag, text: block };
      return {
        tag: block.tag || defaultTag,
        text: typeof block.text === "string" ? block.text.trim() : ""
      };
    };

    // Transform members to match schema
    const processedMembers = (members || []).map(m => ({
      name: normalizeTextBlock(m.name, "h3"),
      role: normalizeTextBlock(m.role, "p"),
      button: {
        text: normalizeTextBlock(
          // handle if old data has string instead of object
          typeof m.button?.text === "string" ? m.button.text : m.button?.text,
          "span"
        ),
        link: typeof m.button?.link === "string" ? m.button.link.trim() : ""
      },
      image: m.image || null
    }));

    // Save or update document
    await TeamSection.findOneAndUpdate(
      {},
      {
        heading: normalizeTextBlock(heading, "h2"),
        description: normalizeTextBlock(description, "p"),
        members: processedMembers
      },
      { upsert: true, new: true, runValidators: true }
    );

    // Delete old images asynchronously
    if (deletedPublicIds.length > 0) {
      const results = await Promise.allSettled(
        deletedPublicIds.map(id => cloudinary.uploader.destroy(id))
      );
      results.forEach((result, i) => {
        if (result.status === "rejected") {
          console.warn(
            `Cloudinary cleanup failed #${i} (id: ${deletedPublicIds[i]}):`,
            result.reason?.message
          );
        }
      });
    }

    res.json({ success: true });
  } catch (err) {
    console.error("[TEAM-SECTION-SAVE]", err);
    res.status(500).json({
      message: "Failed to save team section",
      error: err.message
    });
  }
});


const ReviewCardSchema = new mongoose.Schema(
  {
    rating: { type: Number, default: 5, min: 1, max: 5 },
    reviewText: TextBlockSchema,
    author: { type: String, default: "", trim: true },
    highlighted: { type: Boolean, default: false }
  },
  { _id: false }
);
const ReviewOverlaySchema = new mongoose.Schema(
  {
    ratingText: TextBlockSchema,
    subText: TextBlockSchema,
    userImages: [ImageSchema]          // ← using your existing ImageSchema
  },
  { _id: false }
);
const ReviewsSectionSchema = new mongoose.Schema(
  {
    heading: TextBlockSchema,
    description: TextBlockSchema,

    reviews: [ReviewCardSchema],

    mainImage: {
      type: ImageSchema,
      default: () => ({ url: "", publicId: "", alt: "" })
      // or default: null  ← both are valid choices
    },

    overlay: ReviewOverlaySchema,

    brands: [ImageSchema]              // ← using your existing ImageSchema
  },
  { timestamps: true }
);

const ReviewsSection = mongoose.model("ReviewsSection", ReviewsSectionSchema);
app.get("/api/reviews-section", async (req, res) => {
  try {
    let data = await ReviewsSection.findOne();

    if (!data) {
      data = new ReviewsSection({
        heading: { tag: "h2", text: "What Our Customers Say" },
        description: { tag: "p", text: "Real stories from real people who trusted us" },

        reviews: [
          {
            rating: 5,
            reviewText: { tag: "p", text: "Excellent service and very professional team!" },
            author: "Sarah M.",
            highlighted: true
          },
          {
            rating: 4,
            reviewText: { tag: "p", text: "Good experience overall, highly recommended." },
            author: "Rahul K.",
            highlighted: false
          }
        ],

        mainImage: null,

        overlay: {
          ratingText: { tag: "h3", text: "4.8 / 5" },
          subText: { tag: "p", text: "Based on 340+ verified reviews" },
          userImages: []
        },

        brands: []
      });

      await data.save();
    }

    res.json(data);
  } catch (err) {
    console.error("REVIEWS FETCH ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
app.post("/api/reviews-section", async (req, res) => {
  try {
    const {
      heading,
      description,
      reviews,
      mainImage,          // {url, publicId, alt} | null
      overlay,
      brands,
      deletedPublicIds = [],
    } = req.body;

    // ── 1. COLLECT ALL PUBLIC IDs THAT SHOULD BE DELETED ─────────────────
    const publicIdsToDelete = new Set(
      deletedPublicIds
        .filter(id => typeof id === 'string' && id.trim())
    );

    // Also add IDs from replaced images that are no longer referenced
    // (this is optional safety net — usually frontend already sends them)

    // ── 2. DELETE OLD IMAGES FIRST ───────────────────────────────────────
    if (publicIdsToDelete.size > 0) {
      console.log(`Attempting to delete ${publicIdsToDelete.size} images...`);

      const deleteResults = await Promise.allSettled(
        [...publicIdsToDelete].map(async (publicId) => {
          try {
            const result = await cloudinary.uploader.destroy(publicId, {
              resource_type: "image",
              invalidate: true,           // ← important for CDN cache
            });
            console.log(`Deleted: ${publicId} →`, result);
            return result;
          } catch (e) {
            console.warn(`Delete failed for ${publicId}:`, e.message);
            return null;
          }
        })
      );

      // Optional: you can log how many actually succeeded
    }

    // ── 3. HANDLE NEW/REPLACED IMAGE UPLOADS ─────────────────────────────
    const uploadIfNeeded = async (item) => {
      if (!item?.file) {
        // Existing image or preview URL → keep as is
        return item ? { url: item.url, publicId: item.publicId, alt: item.alt || "" } : null;
      }

      // New file → real upload
      const formData = new FormData();
      formData.append("image", item.file);

      // You can also upload directly from backend if you want more control
      const uploadResult = await cloudinary.uploader.upload(item.file.path || item.file, {
        folder: "reviews",
        resource_type: "image",
      });

      return {
        url: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        alt: item.alt || "",
      };
    };

    // Main image
    let finalMainImage = null;
    if (mainImage && !mainImage.markedForDeletion) {
      finalMainImage = await uploadIfNeeded(mainImage);
    }

    // Overlay images
    const finalOverlayImages = await Promise.all(
      (overlay?.userImages || [])
        .filter(img => !img.markedForDeletion)
        .map(uploadIfNeeded)
    );

    // Brands
    const finalBrands = await Promise.all(
      (brands || [])
        .filter(img => !img.markedForDeletion)
        .map(uploadIfNeeded)
    );

    // ── 4. Prepare final document ────────────────────────────────────────
    const updateData = {
      ...(heading && { heading }),
      ...(description && { description }),
      ...(Array.isArray(reviews) && { reviews }),
      mainImage: finalMainImage,
      overlay: {
        ratingText: overlay?.ratingText || { tag: "h3", text: "" },
        subText: overlay?.subText || { tag: "p", text: "" },
        userImages: finalOverlayImages,
      },
      brands: finalBrands,
    };

    const updated = await ReviewsSection.findOneAndUpdate(
      {},
      { $set: updateData },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    res.json(updated);

  } catch (err) {
    console.error("SAVE REVIEWS ERROR:", err);
    res.status(500).json({ message: err.message });
  }
});
// Assuming TextBlockSchema is already defined somewhere like:
// const TextBlockSchema = new mongoose.Schema({
//   tag: { type: String, default: "p" },
//   text: { type: String, default: "" }
// }, { _id: false });

const ContactSectionDetailSchema = new mongoose.Schema(
  {
    icon: { type: String, default: "" }, // email | phone | location etc.
    label: TextBlockSchema,
    value: TextBlockSchema
  },
  { _id: false }
);

const ContactSectionSchema = new mongoose.Schema(
  {
    // ── LEFT SIDE (mapEmbedUrl removed completely) ──

    // ── RIGHT SIDE ──
    backgroundImage: String,
    backgroundImagePublicId: { type: String, default: null },

    heading: TextBlockSchema,
    description: TextBlockSchema,

    // CONTACT BOXES
    contactDetails: {
      type: [ContactSectionDetailSchema],
      default: []
    }
  },
  { timestamps: true }
);

const ContactSection = mongoose.model("ContactSection", ContactSectionSchema);

// ────────────────────────────────────────────────────────────────
// GET endpoint
// ────────────────────────────────────────────────────────────────
app.get("/api/contact-section", async (req, res) => {
  try {
    let data = await ContactSection.findOne();

    if (!data) {
      data = new ContactSection({
        // mapEmbedUrl removed
        backgroundImage: "",
        backgroundImagePublicId: null,
        heading: { tag: "h2", text: "" },
        description: { tag: "p", text: "" },
        contactDetails: [
          {
            icon: "email",
            label: { tag: "p", text: "Email Address:" },
            value: { tag: "p", text: "" }
          },
          {
            icon: "phone",
            label: { tag: "p", text: "Phone Number:" },
            value: { tag: "p", text: "" }
          }
          // You can add more defaults if needed (e.g. location)
        ]
      });

      await data.save();
    }

    res.json(data);
  } catch (err) {
    console.error("CONTACT SECTION GET ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ────────────────────────────────────────────────────────────────
// POST / UPDATE endpoint
// ────────────────────────────────────────────────────────────────
app.post("/api/contact-section", async (req, res) => {
  try {
    const {
      backgroundImage,
      backgroundImagePublicId,
      heading,
      description,
      contactDetails,
      deletedBackgroundPublicIds = [] // optional
    } = req.body;

    // Delete old image(s) if provided
    if (deletedBackgroundPublicIds.length > 0) {
      await Promise.allSettled(
        deletedBackgroundPublicIds.map(publicId =>
          cloudinary.uploader.destroy(publicId)
        )
      );
    }

    const updated = await ContactSection.findOneAndUpdate(
      {},
      {
        $set: {
          backgroundImage: backgroundImage || "",
          backgroundImagePublicId: backgroundImagePublicId || null,
          heading: heading || {},
          description: description || {},
          contactDetails: contactDetails || []
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    res.json(updated);
  } catch (err) {
    console.error("CONTACT SECTION UPDATE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
  const BlockSchema = new mongoose.Schema(
    {
      type: { type: String, required: true },

      heading: {
        tag: String,
        text: String
      },

      content: { type: Array, default: [] }, // for text content

      // New fields for multiple images
     images: [
  {
    src: String,        // → better name would be: url
    alt: String,
    publicId: String    // ← VERY IMPORTANT - add this!
  }
],
  imageLayout: { type: String, enum: ["single", "two", "three"], default: "single" },
  imagePosition: { type: String, enum: ["left","right","none"], default: "right" }, 

      faqs: [
        {
          question: String,
          answer: String
        }
      ]
    },
    { _id: false }
  );


const DetailPageSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true },
  title: String,

  pageType: { type: String, enum: ["page", "blog"], default: "page" },

  seo: {
    title: String,
    description: String,
    keywords: String
  },

  blocks: { type: [BlockSchema], default: [] },

  // All categories available for blogs
  categories: { type: [String], default: ["Uncategorised"] },

  // ✅ Selected category for this blog
  category: { type: String, default: "Uncategorised" },

  tags: { type: [String], default: [] },

  blogHeading: { type: String, default: "" }

}, { timestamps: true });


  const DetailPage = mongoose.model("DetailPage", DetailPageSchema);
  app.get("/api/detail-page/:slug", async (req, res) => {
    try {
      const page = await DetailPage.findOne({ slug: req.params.slug });
      if (!page) return res.status(404).json({ message: "Page not found" });
      res.json(page);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Server error" });
    }
  });
app.post("/api/detail-page", async (req, res) => {
  try {
   const { slug, title, seo, blocks, pageType, categories, tags, category, blogHeading } = req.body;

    let page = await DetailPage.findOne({ slug });

    if (!page) {
page = new DetailPage({
  slug,
  title,
  seo,
  blocks,
  pageType,
  categories: pageType === "blog"
    ? (categories?.length ? categories : ["Uncategorised"])
    : [],
  category: pageType === "blog"
    ? (category || "Uncategorised")
    : "",
  tags: tags || [],
  blogHeading
});
    } else {
      page.title = title;
      page.seo = seo;
      page.blocks = blocks;
      page.pageType = pageType;
      if (pageType === "blog") {
        page.categories = categories?.length ? categories : ["Uncategorised"];
        page.tags = tags || [];
      } else {
        page.categories = [];
        page.tags = [];
      }
    }

    await page.save();
    res.json(page);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/api/detail-pages", async (req, res) => {
  try {
    const pages = await DetailPage.find(
      { pageType: "page" },   // ✅ FILTER HERE
      "slug title pageType createdAt updatedAt"
    ).sort({ createdAt: -1 });

    res.json(pages);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

app.put("/api/detail-page/:slug", async (req, res) => {
  try {
    const page = await DetailPage.findOne({ slug: req.params.slug });
    if (!page) return res.status(404).json({ message: "Page not found" });

    const {
      categories,
      tags,
      category,
      ...rest
    } = req.body;

    Object.assign(page, rest);

    if (page.pageType === "blog") {
      page.categories = categories?.length ? categories : ["Uncategorised"];
      page.category = category || "Uncategorised";
      page.tags = tags || [];
    } else {
      page.categories = [];
      page.category = "";
      page.tags = [];
    }

    await page.save();
    res.json(page);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.get("/api/blogs", async (req, res) => {
  try {
    const blogs = await DetailPage.find(
      { pageType: "blog" },
      "slug title category createdAt blocks seo"
    ).sort({ createdAt: -1 });

    res.json(blogs);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});
app.get("/api/blogs/:slug", async (req, res) => {
  try {
    const blog = await DetailPage.findOne({
      slug: req.params.slug,
      pageType: "blog"
    });

    if (!blog) return res.status(404).json({ message: "Blog not found" });

    res.json(blog);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});


const SocialLinksSchema = new mongoose.Schema(
  {
    facebook: { type: String, default: "" },
    instagram: { type: String, default: "" },
    whatsapp: { type: String, default: "" }
  },
  { timestamps: true }
);

const SocialLinks = mongoose.model("SocialLinks", SocialLinksSchema);

// ---------- GET ----------
app.get("/api/social-links", async (req, res) => {
  try {
    let data = await SocialLinks.findOne();

    if (!data) {
      data = new SocialLinks({
        facebook: "https://www.facebook.com/Akash.Infraa/",
        instagram: "https://www.instagram.com/akash.infra/",
        whatsapp: "https://wa.me/919915483066"
      });
      await data.save();
    }

    res.json(data);
  } catch (err) {
    console.error("SOCIAL LINKS FETCH ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ---------- POST ----------
app.post("/api/social-links", async (req, res) => {
  try {
    let data = await SocialLinks.findOne();

    if (!data) {
      data = new SocialLinks(req.body);
    } else {
      data.facebook = req.body.facebook || "";
      data.instagram = req.body.instagram || "";
      data.whatsapp = req.body.whatsapp || "";
    }

    await data.save();
    res.json(data);
  } catch (err) {
    console.error("SOCIAL LINKS SAVE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});
const EnquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, required: true },
    investmentType: { type: String, required: true },
    budgetRange: { type: String, required: true },
    preferredSize: { type: String, default: "" },
    locationPreference: { type: String, default: "" },
    message: { type: String, default: "" },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const Enquiry = mongoose.model("Enquiry", EnquirySchema);
app.post("/api/query/submit", async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      investmentType,
      budgetRange,
      preferredSize,
      locationPreference,
      message,
    } = req.body;

    // Validation
    if (!name || !phone || !email || !investmentType || !budgetRange) {
      return res.status(400).json({ message: "Please fill all required fields" });
    }

    const enquiry = new Enquiry({
      name,
      phone,
      email,
      investmentType,
      budgetRange,
      preferredSize,
      locationPreference,
      message,
    });

    await enquiry.save();
    res.json({ success: true, message: "Enquiry submitted successfully!" });
  } catch (err) {
    console.error("ENQUIRY SUBMISSION ERROR:", err);
    res.status(500).json({ message: "Failed to submit enquiry" });
  }
});

// Get all enquiries (admin)
app.get("/api/query/all", async (req, res) => {
  try {
    const enquiries = await Enquiry.find().sort({ createdAt: -1 });
    res.json(enquiries);
  } catch (err) {
    console.error("FETCH ENQUIRIES ERROR:", err);
    res.status(500).json({ message: "Failed to fetch enquiries" });
  }
});
const InvestmentQuerySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String },
  },
  { timestamps: true }
);

const InvestmentQuery = mongoose.model("InvestmentQuery", InvestmentQuerySchema);
app.post("/api/investment/submit", async (req, res) => {
  try {
    const { name, email, phone } = req.body;
    const query = new InvestmentQuery({ name, email, phone });
    await query.save();
    res.status(201).json({ message: "Investment query saved successfully." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save investment query." });
  }
});
app.get("/api/investment/all", async (req, res) => {
  try {
    const queries = await InvestmentQuery.find().sort({ createdAt: -1 }); // newest first
    res.status(200).json(queries);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch investment queries." });
  }
});


  app.listen(PORT, () =>
    console.log(`Server running on http://localhost:${PORT}`)
  );
