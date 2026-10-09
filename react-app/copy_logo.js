const fs = require('fs');
const path = require('path');

const src = "C:\\Users\\hp\\.gemini\\antigravity-ide\\brain\\7ac1d0d1-d573-41f6-ae46-39f1620f6c36\\media__1782146978239.jpg";
const dest = "c:\\Users\\hp\\Desktop\\File_Management\\react-app\\src\\assets\\images\\daphne-logo.jpg";

try {
  fs.copyFileSync(src, dest);
  console.log("Success! File copied to " + dest);
} catch (err) {
  console.error("Error during copy:", err);
}
