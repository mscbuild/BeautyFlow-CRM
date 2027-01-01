@echo off
echo Stopping BeautyFlow CRM...

taskkill /FI "WINDOWTITLE eq BeautyFlow Backend*" /T /F
taskkill /FI "WINDOWTITLE eq BeautyFlow Frontend*" /T /F

echo CRM stopped.
pause
