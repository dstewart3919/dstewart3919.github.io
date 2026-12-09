import{t as e}from"./compiler-deck-DB4Ywf5z.js";import{t}from"./deck-frame-Ce-LgfmJ.js";import{g as n,h as r,l as i}from"./index-DMprDuQl.js";var a=n(r()),o=i(),s=[{id:`hello`,name:`Hello`,code:`#include <iostream>

int main() {
    std::cout << "NEONDECK online" << std::endl;
    return 0;
}
`},{id:`vector`,name:`Vector`,code:`#include <algorithm>
#include <iostream>
#include <vector>

int main() {
    std::vector<int> nums{4, 1, 8, 2};
    std::sort(nums.begin(), nums.end());
    for (int n : nums) std::cout << n << " ";
    std::cout << std::endl;
    return 0;
}
`},{id:`read`,name:`Read stdin`,stdin:`Ada
`,code:`#include <iostream>
#include <string>

int main() {
    std::string name;
    std::getline(std::cin, name);
    std::cout << "hello " << name << std::endl;
    return 0;
}
`}];function c(){let[n,r]=(0,a.useState)(s[0]);return(0,o.jsx)(t,{children:(0,o.jsxs)(`main`,{className:`flex flex-col gap-3`,children:[(0,o.jsxs)(`section`,{className:`glow-panel p-4`,children:[(0,o.jsx)(`p`,{className:`kicker m-0`,children:`Open deck`}),(0,o.jsx)(`h1`,{className:`lesson-title m-0 text-3xl`,children:`Free compile`}),(0,o.jsx)(`p`,{className:`prose-block m-0 mt-2`,children:`Scratch space. Nothing here is saved on a server. Your source stays in this browser until you leave.`}),(0,o.jsx)(`div`,{className:`mt-3 flex flex-wrap gap-2`,children:s.map(e=>(0,o.jsx)(`button`,{type:`button`,className:`chip`,"data-on":n.id===e.id?`true`:`false`,onClick:()=>r(e),children:e.name},e.id))})]}),(0,o.jsx)(e,{seed:n.id,initialCode:n.code,initialStdin:n.stdin??``})]})})}export{c as component};