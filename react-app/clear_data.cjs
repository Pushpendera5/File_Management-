const fs = require('fs');
const path = require('path');

function processDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.jsx')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      
      const regex = /const data = \[([\s\S]*?)\];/g;
      
      if (regex.test(content)) {
        content = content.replace(regex, 'const data = [];');
        fs.writeFileSync(fullPath, content);
        console.log('Cleared data in:', fullPath);
      }
      
      const kpiRegex = /<h3>[\d,\/]+<\/h3>/g;
      if (kpiRegex.test(content)) {
        content = content.replace(kpiRegex, '<h3>0</h3>');
        fs.writeFileSync(fullPath, content);
        console.log('Cleared KPIs in:', fullPath);
      }
      
      // Dashboard has movementData and alertsData
      const dashRegex1 = /const movementData = \[([\s\S]*?)\];/g;
      const dashRegex2 = /const alertsData = \[([\s\S]*?)\];/g;
      const dashRegex3 = /const filesData = \[([\s\S]*?)\];/g;
      const rfidDash1 = /const readerStatus = \[([\s\S]*?)\];/g;
      const rfidDash2 = /const recentEvents = \[([\s\S]*?)\];/g;
      const rfidDash3 = /const readerStatusData = \[([\s\S]*?)\];/g;
      const invDash = /const missingFilesList = \[([\s\S]*?)\];/g;
      
      if (dashRegex1.test(content)) { content = content.replace(dashRegex1, 'const movementData = [];'); fs.writeFileSync(fullPath, content); console.log('Cleared movementData in:', fullPath); }
      if (dashRegex2.test(content)) { content = content.replace(dashRegex2, 'const alertsData = [];'); fs.writeFileSync(fullPath, content); console.log('Cleared alertsData in:', fullPath); }
      if (dashRegex3.test(content)) { content = content.replace(dashRegex3, 'const filesData = [];'); fs.writeFileSync(fullPath, content); console.log('Cleared filesData in:', fullPath); }
      if (rfidDash1.test(content)) { content = content.replace(rfidDash1, 'const readerStatus = [];'); fs.writeFileSync(fullPath, content); console.log('Cleared readerStatus in:', fullPath); }
      if (rfidDash2.test(content)) { content = content.replace(rfidDash2, 'const recentEvents = [];'); fs.writeFileSync(fullPath, content); console.log('Cleared recentEvents in:', fullPath); }
      if (rfidDash3.test(content)) { content = content.replace(rfidDash3, 'const readerStatusData = [];'); fs.writeFileSync(fullPath, content); console.log('Cleared readerStatusData in:', fullPath); }
      if (invDash.test(content)) { content = content.replace(invDash, 'const missingFilesList = [];'); fs.writeFileSync(fullPath, content); console.log('Cleared missingFilesList in:', fullPath); }
    }
  }
}

processDir('c:/Users/hp/Desktop/File_Management/react-app/src/pages');
