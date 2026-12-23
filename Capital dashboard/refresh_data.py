"""Refresh the static snapshot while preserving the dashboard markup."""
from pathlib import Path
import json,re
root=Path(__file__).resolve().parent
source=root.parent/'legaltech-mcp/data/transactions.json'
data=json.loads(source.read_text())
payload=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('>','\\u003e').replace('&','\\u0026')
page=root/'index.html'
text=page.read_text()
text,n=re.subn(r'(<script id="dataset" type="application/json">).*?(</script>)',lambda m:m.group(1)+payload+m.group(2),text,count=1,flags=re.S)
if n!=1:raise RuntimeError('Embedded dataset block missing')
page.write_text(text)
print('Updated embedded dataset:',data['dataset_version'])
