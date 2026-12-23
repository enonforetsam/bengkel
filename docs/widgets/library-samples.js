// The library can open before setup. These little examples never read a workspace.
const librarySamples={
  notepad:'<span class="wl-sample"><b>Ideas</b><i></i><i></i><i></i></span>',
  sticky:'<span class="wl-sample"><span>Kopi at<b>3 pm</b></span></span>',
  checklist:'<span class="wl-sample"><span>Draft</span><span>Review</span><span>Send</span></span>',
  htmlbox:'<span class="wl-sample"><span>&lt;h1&gt;<b>Hi!</b>&lt;/h1&gt;</span><strong>Hi!</strong></span>',
  calendar:'<span class="wl-sample"><b>June</b><span>'+
    Array.from({length:21},(_,i)=>'<span>'+(i+1)+'</span>').join('')+'</span></span>',
  database:'<span class="wl-sample"><b>Item</b><b>Qty</b>'+
    '<span>Beans</span><span>8</span><span>Milk</span><span>12</span><span>Cups</span><span>24</span></span>',
  insights:'<span class="wl-sample"><span>Orders</span><b>128</b><span>+24%</span>'+
    '<span class="wl-bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></span>'
};
