"""Build the small, synthetic workbook for the public read-only example.
Optional tool for contributors. Run from the repository root with XlsxWriter.
"""
from datetime import datetime
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import xlsxwriter
dest=Path("example")/"Projects.xlsx"
dest.parent.mkdir(exist_ok=True)
book=xlsxwriter.Workbook(str(dest),{'strings_to_urls':False})
book.set_properties({'title':'Projects', 'subject':'CellDusk example',
    'author':'CellDusk', 'created':datetime(2026,1,1)})
ws=book.add_worksheet('Projects')
ws.hide_gridlines(2)
ws.set_zoom(105)
ws.set_tab_color('#127D67')
for i,w in enumerate([3,24,17,13,13,13,19,4,22,18,3]): ws.set_column(i,i,w)
ws.set_default_row(24)
ws.set_row(0,12)
ws.set_row(1,34)
ws.set_row(2,26)
ws.set_row(3,12)
ws.set_row(4,27)
ws.set_row(14,30)
ws.set_row(15,14)
ws.set_row(16,26)
ws.set_row(17,26)
ws.set_selection('D6')
ws.set_landscape()
ws.fit_to_pages(1,1)
ws.print_area('A1:K19')
ws.set_margins(.35,.35,.4,.4)
def style(size=13,color='#142434',fill='#FFFFFF',align='left',bold=False,**attrs):
    return book.add_format(dict(font_name='Calibri',font_size=size,font_color=color,bg_color=fill,
        align=align,valign='vcenter',bold=bold,indent=0 if align=='center' else 1,**attrs))
def band(r,c,d,value,fmt):
    ws.merge_range(r-1,c-1,r-1,d-1,value,fmt)
heading=style(21,'#122434','#E4F1F1',bold=True)
caption=style(12,'#325966','#E4F1F1')
title=style(13,'#0E4039','#D2ECE5',bold=True)
hnum=style(13,'#0E4039','#D2ECE5','right',True)
band(2,2,7,'Studio schedule',heading)
band(3,2,7,'Weekly plan    /    June 3–7',caption)
band(2,9,10,'Workload',heading)
band(3,9,10,'Hours by team',caption)
for c,value in enumerate(['Project','Team','Planned','Logged','Left','Status'],start=1):ws.write(4,c,value,hnum if c in [3,4,5] else title)
ws.write('I5','Team',title)
ws.write('J5','Logged',hnum)
lines=[
 ('Atlas','Design',12,9,'On track'),
 ('Cedar','Editorial',8,8,'Done'),
 ('Orbit','Research',16,9,'Due soon'),
 ('Harbor','Design',14,8,'On track'),
 ('Summit','Research',6,6,'Done'),
 ('Maple','Editorial',12,5,'At risk'),
 ('Forest','Design',10,7,'On track'),
 ('Beacon','Editorial',8,5,'Due soon'),
 ('Nova','Research',14,14,'Done')]
fills=['#FFFFFF','#F1F5F8']
tags={k:style(12,fg,bg,'center',True) for k,fg,bg in [
 ('On track','#00592B','#D6F4DE'),('Due soon','#773D00','#FFE5B5'),
 ('At risk','#870A1A','#FFD5D9'),('Done','#183D79','#D7E8FC')]}
for i,(project,team,plan,used,status) in enumerate(lines,6):
    bg=fills[i%2]
    for c,value in enumerate([project,team,plan,used],start=1):
        ws.write(i-1,c,value,style(fill=bg,align='right' if c>2 else 'left',bold=c==1))
    ws.write_formula('F'+str(i),'=D%d-E%d'%(i,i),style(fill=bg,align='right'),plan-used)
    ws.write('G'+str(i),status,tags[status])
for i,team in enumerate(['Design','Editorial','Research'],6):
    ws.write('I'+str(i),team,style(fill=fills[i%2]))
    total=sum(row[3] for row in lines if row[1]==team)
    ws.write_formula('J'+str(i),'=SUMIF($C$6:$C$14,I%d,$E$6:$E$14)'%i,style(fill=fills[i%2],align='right'),total)
ws.conditional_format('J6:J8',{'type':'data_bar','bar_color':'#91D6CE','min_type':'num','min_value':0,'max_type':'num','max_value':36})
band(10,9,10,'Status counts',title)
for i,(tag,fmt) in enumerate(tags.items(),11):
    ws.write('I'+str(i),tag,fmt)
    ws.write_formula('J'+str(i),'=COUNTIF($G$6:$G$14,I%d)'%i,style(13,fill=fills[i%2],align='right'),sum(r[4]==tag for r in lines))
band(15,2,3,'Total hours',title)
for col,total in zip('DEF',[sum(t[2] for t in lines),sum(t[3] for t in lines),sum(t[2]-t[3] for t in lines)]):
    ws.write_formula(col+'15','=SUM('+col+'6:'+col+'14)',hnum,total)
ws.write('G15','',title)
band(17,2,7,'Review notes',title)
band(18,2,7,'Check Maple with Editorial. Confirm the Orbit handoff on Friday.',style(12,fill=fills[1]))
book.close()
with ZipFile(dest) as z:
    assert z.testzip() is None
    assert not any('externalLink' in n or n.lower().endswith('.bin') for n in z.namelist())
    for name in z.namelist():
        if name.endswith('.xml') or name.endswith('.rels'):
            buf=z.read(name)
            ET.fromstring(buf)
            assert b'TargetMode="External"' not in buf
print(dest,dest.stat().st_size)
