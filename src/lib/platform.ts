/** Platform owner details shown on lock screens, renewal reminders and the Contact page. */
const PAYMENT_NUMBER = "0300-7955184";

export const PLATFORM_APP = {
  name: "Pioneer Business Empire",
  short: "PBE",
  slogan: "BUILD. MANAGE. GROW.",
};

export const PLATFORM_SUPPORT = {
  name: "Pioneer Digital Solutions",
  /** International format for WhatsApp links. */
  whatsapp: "923127955084",
  displayPhone: "0312-7955084",
  internationalPhone: "+92 312 7955084",
  email: "careingfine@gmail.com",
  /** Where client stores send subscription payments. */
  paymentDetails: `JazzCash / EasyPaisa / SadaPay ${PAYMENT_NUMBER}`,
  paymentMethods: [
    { name: "JazzCash", number: PAYMENT_NUMBER },
    { name: "EasyPaisa", number: PAYMENT_NUMBER },
    { name: "SadaPay", number: PAYMENT_NUMBER },
  ],
  flagship: { name: "CareingFine", url: "https://careingfine.com", label: "careingfine.com" },
};
