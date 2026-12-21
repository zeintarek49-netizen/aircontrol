// =====================================================================
//  AirControl website settings - the ONLY file you need to edit.
//  Save it, upload the website again, done.
// =====================================================================
window.AIRCONTROL_SITE = {
    // Prices shown on the website (numbers only).
    priceMonthly: 20,
    priceYearly: 150,
    currencySymbol: "$",
    trialDays: 14,

    // Gumroad checkout links for your AirControl membership
    // (Gumroad > Products > AirControl > Share). Monthly and yearly can be the same link.
    // Leave empty until your store is ready: the Buy buttons then send people
    // to the free trial download instead.
    // The product must be PUBLISHED on Gumroad before these links work.
    checkoutMonthly: "https://zeintar5.gumroad.com/l/aircontrol?recurrence=monthly",
    checkoutYearly: "https://zeintar5.gumroad.com/l/aircontrol?recurrence=yearly",

    // Direct link to the installer (for example a GitHub Release asset).
    // Leave empty to use "downloads/AirControl-Setup.exe" on this website.
    // "latest" always gives the newest release, as long as the file is named AirControl-Setup.exe.
    downloadUrl: "https://github.com/zeintarek49-netizen/aircontrol-downloads/releases/latest/download/AirControl-Setup.exe",
    version: "1.0.1",
    downloadSizeMb: 137,

    // Shown on the website and in the legal pages.
    supportEmail: "aircontrolsupport@gmail.com",
    companyName: "AirControl",      // your business or full name, as on your Gumroad profile

    // Set to true once the installer is code-signed (hides the SmartScreen help).
    signedInstaller: false
};
