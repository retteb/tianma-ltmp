$ErrorActionPreference = "Stop"
python -m pip install -e "./data-pipeline[test]"
python -m pytest data-pipeline/tests
npm run data:preview
npm run build
npm run test:all
Write-Host "Preview verified. Open http://localhost:4321 with npm run dev"
