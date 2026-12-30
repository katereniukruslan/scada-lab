import { AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger } from '@angular/aria/accordion';
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { screenMenu } from '../../../core/navigation';
import { MAIN_TEXTS } from '../main.texts';

@Component({
    selector: 'hmi-screen-menu',
    imports: [AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger, RouterLink, RouterLinkActive],
    templateUrl: './screen-menu.template.html',
    styleUrl: './screen-menu.style.css',
})
export class ScreenMenu {
    protected readonly texts = MAIN_TEXTS;

    protected readonly menu = screenMenu(inject(Router).config);
}
